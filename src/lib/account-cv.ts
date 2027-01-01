import "server-only";
import { db, lockUser, type Tx } from "./db";
import { deleteObject, headObject } from "./r2";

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

export type NewSavedCv = { key: string; name: string; size: number };

/** Moves the daily email to a CV replaced on the dashboard, when the newest search used the saved one. */
export async function moveNewestSearch(tx: Tx, userId: string, key: string) {
  const [user, newest] = await Promise.all([
    tx.user.findUnique({ where: { id: userId }, select: { cvKey: true } }),
    tx.search.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true, cvKey: true } }),
  ]);
  if (!newest || newest.cvKey !== user?.cvKey) return;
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
        await tx.cvProfile.deleteMany({ where: { cvKey: key } });
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    console.error("removing a replaced CV failed", error);
  }
}

/**
 * "Delete CV": every CV file of this person (the saved one and those on their searches) and what was read from
 * them, then the saved fields and the daily email, which can't run without a CV. Files go first: if storage fails,
 * the database still lists them and the person can try again.
 */
export async function deleteAllCvs(userId: string) {
  await db().$transaction(
    async (tx) => {
      await lockUser(tx, userId);
      const [user, searches] = await Promise.all([
        tx.user.findUnique({ where: { id: userId }, select: { cvKey: true } }),
        tx.search.findMany({ where: { userId }, distinct: ["cvKey"], select: { cvKey: true } }),
      ]);
      const keys = [...new Set([user?.cvKey, ...searches.map((s) => s.cvKey)].filter((k) => k != null))];
      await Promise.all(keys.map((key) => deleteObject(key)));
      await tx.cvProfile.deleteMany({ where: { cvKey: { in: keys } } });
      await tx.user.update({ where: { id: userId }, data: { cvKey: null, cvName: null, cvSize: null, cvSavedAt: null } });
      await tx.search.updateMany({ where: { userId }, data: { dailyEmails: false } });
    },
    { timeout: 30_000 },
  );
}

/** Whether the 07:00 run can use this search's CV: it was read, or the file is still there to read. */
export async function cvStillThere(cvKey: string) {
  const profile = await db().cvProfile.findUnique({ where: { cvKey }, select: { status: true } });
  return profile?.status === "ready" || (await headObject(cvKey)) !== null;
}

export const DAILY_NEEDS_CV = "Your daily email needs a CV. It turns back on with your next search.";
