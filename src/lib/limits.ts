import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { setSavedCv } from "./account-cv";
import { headObject } from "./r2";
import { db, lockUser, type Tx } from "./db";
import type { Account } from "./session";
import { DAILY_CHECK_LIMIT, DAILY_CV_LIMIT, DAILY_LETTER_LIMIT, DAILY_SEARCH_LIMIT, type LetterKind } from "./validation";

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

/** OWNER_EMAILS: comma-separated, no daily limits. Only for an email that has been verified. */
export function isOwner({ email, emailVerified }: Pick<Account, "email" | "emailVerified">) {
  if (!emailVerified) return false;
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
  if (isOwner(account)) return null;
  const now = new Date();
  return quota(await searchesToday(db(), account.id, now), DAILY_SEARCH_LIMIT, now);
}

const cvsToday = (tx: Tx, userId: string) => tx.cvUpload.count({ where: { userId, readAt: { gte: lagosDay().start } } });

/** Whether the person can add another CV today. Asked before an upload; `countCv` is what counts it. */
export async function mayAddCv(account: Account) {
  return isOwner(account) || (await cvsToday(db(), account.id)) < DAILY_CV_LIMIT;
}

/** Uses one of the day's CVs the first time a file is handed over to be read. False when none are left. Needs lockUser. */
async function countCv(tx: Tx, account: Account, cvKey: string) {
  const upload = await tx.cvUpload.upsert({ where: { cvKey }, create: { userId: account.id, cvKey }, update: {} });
  if (upload.readAt) return true;
  if (!isOwner(account) && (await cvsToday(tx, account.id)) >= DAILY_CV_LIMIT) return false;
  await tx.cvUpload.update({ where: { cvKey }, data: { readAt: new Date() } });
  return true;
}

export async function addCvWithinLimit(account: Account, cvKey: string) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    return countCv(tx, account, cvKey);
  });
}

/** Saves the search (and its CV to the account, if asked) when the person has one left today; otherwise says when. */
export async function createSearchWithinLimit(
  account: Account,
  data: Omit<Prisma.SearchUncheckedCreateInput, "userId" | "email">,
  saveCv: { key: string; name: string } | null,
  /** The CV was uploaded for this search, not taken from the account. */
  newCv: boolean,
) {
  return db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    // Checked again under the lock: the CV may have been deleted or replaced in another tab since the route looked.
    const file = data.cvKey ? await headObject(data.cvKey) : null;
    if (data.cvKey && !file) return { search: null, replacedCv: null, quota: null, cvLimit: false };
    if (!isOwner(account)) {
      const now = new Date();
      const used = await searchesToday(tx, account.id, now);
      if (used >= DAILY_SEARCH_LIMIT) {
        return { search: null, replacedCv: null, quota: quota(used, DAILY_SEARCH_LIMIT, now), cvLimit: false };
      }
    }
    if (newCv && data.cvKey && !(await countCv(tx, account, data.cvKey))) {
      return { search: null, replacedCv: null, quota: null, cvLimit: true };
    }
    const search = await tx.search.create({ data: { ...data, userId: account.id, email: account.email } });
    const replacedCv = saveCv && file && (await setSavedCv(tx, account.id, { ...saveCv, size: file.size }));
    return { search, replacedCv: replacedCv || null, quota: null, cvLimit: false };
  });
}

/** How long an unfinished letter or CV check holds its place. Longer than the AI can take (ai.ts). */
export const RESERVED_MS = 2 * 60 * 1000;

/** Today's letters: the written ones, and those being written right now. */
const lettersToday = (tx: Tx, userId: string, now: Date) =>
  tx.letter.count({
    where: {
      userId,
      createdAt: { gte: lagosDay(now).start },
      OR: [{ body: { not: null } }, { createdAt: { gte: new Date(now.getTime() - RESERVED_MS) } }],
    },
  });

/** Letters left today, or null for the owner. */
export async function letterQuota(account: Account): Promise<Quota | null> {
  if (isOwner(account)) return null;
  const now = new Date();
  return quota(await lettersToday(db(), account.id, now), DAILY_LETTER_LIMIT, now);
}

type Reserved = { kind: "ok"; id: string } | { kind: "busy" } | { kind: "limit"; quota: Quota };

/** Takes one of today's letters before the writing starts, so two taps can't both use the last one. */
export async function reserveLetter(account: Account, jobId: string, kind: LetterKind): Promise<Reserved> {
  return db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    const now = new Date();
    const writing = await tx.letter.findFirst({
      where: { userId: account.id, jobId, kind, body: null, createdAt: { gte: new Date(now.getTime() - RESERVED_MS) } },
      select: { id: true },
    });
    if (writing) return { kind: "busy" };
    if (!isOwner(account)) {
      const used = await lettersToday(tx, account.id, now);
      if (used >= DAILY_LETTER_LIMIT) return { kind: "limit", quota: quota(used, DAILY_LETTER_LIMIT, now) };
    }
    const letter = await tx.letter.create({ data: { userId: account.id, jobId, kind }, select: { id: true } });
    return { kind: "ok", id: letter.id };
  });
}

/** Today's CV checks: the finished ones, and one being made right now. */
const checksToday = (tx: Tx, userId: string, now: Date) =>
  tx.cvCheck.count({
    where: {
      userId,
      createdAt: { gte: lagosDay(now).start },
      OR: [{ doneAt: { not: null } }, { createdAt: { gte: new Date(now.getTime() - RESERVED_MS) } }],
    },
  });

/** CV checks left today, or null for the owner. */
export async function checkQuota(account: Account): Promise<Quota | null> {
  if (isOwner(account)) return null;
  const now = new Date();
  return quota(await checksToday(db(), account.id, now), DAILY_CHECK_LIMIT, now);
}

/** Takes one of today's checks before it starts, so two taps can't start two. */
export async function reserveCheck(account: Account, cvKey: string): Promise<Reserved> {
  return db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    const now = new Date();
    const checking = await tx.cvCheck.findFirst({
      where: { userId: account.id, doneAt: null, createdAt: { gte: new Date(now.getTime() - RESERVED_MS) } },
      select: { id: true },
    });
    if (checking) return { kind: "busy" };
    if (!isOwner(account)) {
      const used = await checksToday(tx, account.id, now);
      if (used >= DAILY_CHECK_LIMIT) return { kind: "limit", quota: quota(used, DAILY_CHECK_LIMIT, now) };
    }
    const check = await tx.cvCheck.create({ data: { userId: account.id, cvKey }, select: { id: true } });
    return { kind: "ok", id: check.id };
  });
}
