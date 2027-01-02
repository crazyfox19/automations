import "server-only";
import { clearChecks } from "./cv-checks";
import { db, lockUser, type Tx } from "./db";
import { deleteObject, UPLOAD_SECONDS } from "./r2";

export type SavedCv = { name: string; size: number; savedAt: Date };

/** What pages may know about the saved CV. Its key stays on the server. */
export async function savedCv(userId: string): Promise<SavedCv | null> {
  const user = await db().user.findUnique({
    where: { id: userId },
    select: { cvKey: true, cvName: true, cvSize: true, cvSavedAt: true },
  });
  if (!user?.cvKey || !user.cvSavedAt) return null;
  return { name: user.cvName ?? "CV", size: user.cvSize ?? 0, savedAt: user.cvSavedAt };
}

export async function savedCvKey(userId: string) {
  return (await db().user.findUnique({ where: { id: userId }, select: { cvKey: true } }))?.cvKey ?? null;
}

/** Whether "Delete CV" has anything to delete: a saved CV, one on any of their searches, or one only uploaded. */
export async function hasAnyCv(userId: string) {
  const [user, search, upload] = await Promise.all([
    savedCvKey(userId),
    db().search.findFirst({ where: { userId, cvKey: { not: null } }, select: { id: true } }),
    db().cvUpload.findFirst({ where: { userId, readAt: { not: null }, removedAt: null }, select: { id: true } }),
  ]);
  return user !== null || search !== null || upload !== null;
}

export type NewSavedCv = { key: string; name: string; size: number };

/** Moves the daily email to a CV replaced on the dashboard, when the newest search used the saved one. */
export async function moveNewestSearch(tx: Tx, userId: string, key: string) {
  const [user, newest] = await Promise.all([
    tx.user.findUnique({ where: { id: userId }, select: { cvKey: true } }),
    tx.search.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true, cvKey: true } }),
  ]);
  if (!newest?.cvKey || newest.cvKey !== user?.cvKey) return;
  await tx.search.update({ where: { id: newest.id }, data: { cvKey: key } });
}

/** Points the account at this CV. Returns the key of the CV it replaces when nothing else uses that file. */
export async function setSavedCv(tx: Tx, userId: string, cv: NewSavedCv) {
  const before = await tx.user.findUnique({ where: { id: userId }, select: { cvKey: true } });
  await tx.user.update({
    where: { id: userId },
    data: { cvKey: cv.key, cvName: cv.name, cvSize: cv.size, cvSavedAt: new Date() },
  });
  const old = before?.cvKey;
  if (!old || old === cv.key) return null;
  return (await tx.search.findFirst({ where: { cvKey: old }, select: { id: true } })) ? null : old;
}

/** Removes the kept scores of these CVs, unless another CV has the same text. Before their profiles go: the text is there. */
async function dropScores(tx: Tx, keys: string[]) {
  await tx.$executeRaw`
    DELETE FROM job_scores s USING cv_profiles p
    WHERE p.cv_key = ANY(${keys}) AND s.cv_hash = encode(sha256(convert_to(p.cv_text, 'UTF8')), 'hex')
      AND NOT EXISTS (SELECT 1 FROM cv_profiles o WHERE o.cv_text = p.cv_text AND o.cv_key <> ALL(${keys}))`;
}

/** Removes a replaced CV, its file and what was read from it, unless something has started using it again. */
export async function dropUnusedCv(userId: string, key: string | null) {
  if (!key) return;
  try {
    await db().$transaction(
      async (tx) => {
        await lockUser(tx, userId);
        const [search, user] = await Promise.all([
          tx.search.findFirst({ where: { cvKey: key }, select: { id: true } }),
          tx.user.findFirst({ where: { cvKey: key }, select: { id: true } }),
        ]);
        if (search || user) return;
        await deleteObject(key);
        await dropScores(tx, [key]);
        await tx.cvProfile.deleteMany({ where: { cvKey: key } });
        await tx.cvUpload.updateMany({ where: { cvKey: key }, data: { removedAt: new Date() } });
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    console.error("removing a replaced CV failed", error);
  }
}

/**
 * Removes every CV file of this person (saved, on their searches, or only uploaded) and what was read from them.
 * Throws when storage fails, before the database changes. Needs lockUser.
 */
export async function removeCvFiles(tx: Tx, userId: string) {
  const [user, searches, uploads] = await Promise.all([
    tx.user.findUnique({ where: { id: userId }, select: { cvKey: true } }),
    tx.search.findMany({ where: { userId, cvKey: { not: null } }, distinct: ["cvKey"], select: { cvKey: true } }),
    tx.cvUpload.findMany({ where: { userId, removedAt: null }, select: { cvKey: true, createdAt: true } }),
  ]);
  const own = [...new Set([user?.cvKey, ...searches.map((s) => s.cvKey), ...uploads.map((u) => u.cvKey)])].filter((k) => k != null);
  // Before sign-in existed, one file could be used for searches under two emails. The other person keeps theirs.
  const shared = await tx.search.findMany({
    where: { cvKey: { in: own }, OR: [{ userId: null }, { userId: { not: userId } }] },
    select: { cvKey: true },
  });
  const keys = own.filter((key) => !shared.some((s) => s.cvKey === key));
  await Promise.all(keys.map((key) => deleteObject(key)));
  // An upload still on its way in another tab would arrive after this, and nothing would remove it.
  const open = uploads.filter((u) => keys.includes(u.cvKey) && Date.now() - u.createdAt.getTime() < UPLOAD_SECONDS * 1000);
  for (const { cvKey } of open) {
    setTimeout(
      () => deleteObject(cvKey).catch((error) => console.error("removing a late upload failed", error)),
      (UPLOAD_SECONDS + 60) * 1000,
    ).unref();
  }
  await dropScores(tx, keys);
  await tx.cvProfile.deleteMany({ where: { cvKey: { in: keys } } });
  // The rows stay, so the day's count does too. They go with the account.
  await tx.cvUpload.updateMany({ where: { userId, removedAt: null }, data: { removedAt: new Date() } });
}

/**
 * "Delete CV": every CV file of this person, what was read from them and their CV check. Their searches stay, without a CV, and
 * the daily email stops until they turn it back on. Files go first: if storage fails, the database still lists
 * them and the person can try again.
 */
export async function deleteAllCvs(userId: string) {
  await db().$transaction(
    async (tx) => {
      await lockUser(tx, userId);
      await removeCvFiles(tx, userId);
      await clearChecks(tx, userId);
      await tx.user.update({ where: { id: userId }, data: { cvKey: null, cvName: null, cvSize: null, cvSavedAt: null } });
      await tx.search.updateMany({ where: { userId }, data: { cvKey: null, extraRoles: [], dailyEmails: false } });
    },
    { timeout: 30_000 },
  );
}
