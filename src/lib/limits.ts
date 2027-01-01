import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { setSavedCv } from "./account-cv";
import { headObject } from "./r2";
import { db, lockUser, type Tx } from "./db";
import type { Account } from "./session";
import { DAILY_SEARCH_LIMIT } from "./validation";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Lagos is UTC+1 all year. */
const LAGOS_MS = HOUR_MS;

/** What is left today. `now` is the server's clock, so a wrong clock on the phone can't change the countdown. */
export type Quota = { left: number; limit: number; resetsAt: string; now: string };

/** The current day in Lagos: when it started and when the next one starts. */
export function lagosDay(now = new Date()) {
  const start = Math.floor((now.getTime() + LAGOS_MS) / DAY_MS) * DAY_MS - LAGOS_MS;
  return { start: new Date(start), end: new Date(start + DAY_MS) };
}

/** OWNER_EMAILS: comma-separated, no daily limits. */
export function isOwner(email: string) {
  return (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

export function quota(used: number, limit: number, now = new Date()): Quota {
  return {
    left: Math.max(0, limit - used),
    limit,
    resetsAt: lagosDay(now).end.toISOString(),
    now: now.toISOString(),
  };
}

const searchesToday = (tx: Tx, userId: string, now: Date) =>
  tx.search.count({ where: { userId, createdAt: { gte: lagosDay(now).start }, counted: true } });

/** Searches left today, or null for the owner. */
export async function searchQuota(account: Account): Promise<Quota | null> {
  if (isOwner(account.email)) return null;
  const now = new Date();
  return quota(await searchesToday(db(), account.id, now), DAILY_SEARCH_LIMIT, now);
}

/** Saves the search (and its CV to the account, if asked) when the person has one left today; otherwise says when. */
export async function createSearchWithinLimit(
  account: Account,
  data: Omit<Prisma.SearchUncheckedCreateInput, "userId" | "email">,
  saveCv: { key: string; name: string } | null,
) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    // Checked again under the lock: the CV may have been deleted or replaced in another tab since the route looked.
    const file = await headObject(data.cvKey);
    if (!file) return { search: null, replacedCv: null, quota: null };
    if (!isOwner(account.email)) {
      const now = new Date();
      const used = await searchesToday(tx, account.id, now);
      if (used >= DAILY_SEARCH_LIMIT) {
        return { search: null, replacedCv: null, quota: quota(used, DAILY_SEARCH_LIMIT, now) };
      }
    }
    const search = await tx.search.create({ data: { ...data, userId: account.id, email: account.email } });
    const replacedCv = saveCv && (await setSavedCv(tx, account.id, { ...saveCv, size: file.size }));
    return { search, replacedCv, quota: null };
  });
}
