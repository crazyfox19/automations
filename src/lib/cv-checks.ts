import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Ad, Point } from "./cv-checker";
import { dayAndTime } from "./dates";
import { db, lockUser, type Tx } from "./db";
import { lagosDay, RESERVED_MS } from "./limits";
import { plainText } from "./plain-text";

/** How many of the newest search's ads a CV is compared with. */
const MAX_ADS = 10;
const MAX_AD_CHARS = 6000;

/** The CV a check reads: the saved one, or else the newest search's. And that search. */
export async function checkInput(userId: string) {
  const [user, newest] = await Promise.all([
    db().user.findUnique({ where: { id: userId }, select: { cvKey: true } }),
    db().search.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, cvKey: true, roles: true, status: true, createdAt: true },
    }),
  ]);
  return { cvKey: user?.cvKey ?? newest?.cvKey ?? null, saved: Boolean(user?.cvKey), newest };
}

/** The search's best-scored jobs that have an ad, kept with the job or else in the pool of collected ads. */
export async function bestAds(searchId: string): Promise<Ad[]> {
  const jobs = await db().$queryRaw<{ title: string; company: string; ad: string }[]>`
    SELECT j.title, j.company, COALESCE(NULLIF(j.description, ''), p.description) AS ad
    FROM jobs j LEFT JOIN job_pool p ON p.url = j.url
    WHERE j.search_id = ${searchId}::uuid AND j.score IS NOT NULL
      AND COALESCE(NULLIF(j.description, ''), p.description, '') <> ''
    ORDER BY j.score DESC, j.created_at DESC, j.id
    LIMIT ${MAX_ADS * 2}`;
  return jobs
    .map(({ title, company, ad }) => ({ title, company, text: plainText(ad).slice(0, MAX_AD_CHARS) }))
    .filter((ad) => ad.text)
    .slice(0, MAX_ADS);
}

const EMPTY = { cvKey: null, points: Prisma.DbNull, ads: null };

/**
 * Empties this person's checks, except `keep`: what stays is who and when, to count the day's checks. Those of earlier
 * days go. One being made right now is emptied too, and `finishCheck` then throws its result away. Needs lockUser.
 */
export async function clearChecks(tx: Tx, userId: string, keep?: string) {
  const others = { userId, ...(keep && { id: { not: keep } }) };
  await tx.cvCheck.deleteMany({ where: { ...others, createdAt: { lt: lagosDay().start } } });
  await tx.cvCheck.updateMany({ where: others, data: EMPTY });
}

/** Saves a check's result in place of the one before. False when the CV was deleted while it was being made. */
export async function finishCheck(userId: string, id: string, points: Point[], ads: number) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, userId);
    const check = await tx.cvCheck.findUnique({ where: { id }, select: { cvKey: true } });
    if (!check?.cvKey) {
      await tx.cvCheck.deleteMany({ where: { id } });
      return false;
    }
    await tx.cvCheck.update({ where: { id }, data: { points, ads, doneAt: new Date() } });
    await clearChecks(tx, userId, id);
    return true;
  });
}

export type CheckResult = { points: Point[]; ads: number; day: string; time: string; cvKey: string };

export async function lastCheck(userId: string): Promise<{ result: CheckResult | null; checking: boolean }> {
  const [done, running] = await Promise.all([
    db().cvCheck.findFirst({
      where: { userId, doneAt: { not: null }, cvKey: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { points: true, ads: true, doneAt: true, cvKey: true },
    }),
    db().cvCheck.findFirst({
      where: { userId, doneAt: null, cvKey: { not: null }, createdAt: { gte: new Date(Date.now() - RESERVED_MS) } },
      select: { id: true },
    }),
  ]);
  const result = done?.doneAt &&
    done.cvKey && { points: (done.points ?? []) as Point[], ads: done.ads ?? 0, ...dayAndTime(done.doneAt), cvKey: done.cvKey };
  return { result: result || null, checking: running !== null };
}
