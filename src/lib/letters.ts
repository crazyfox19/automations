import "server-only";
import { db } from "./db";
import { RESERVED_MS } from "./limits";
import { plainText } from "./plain-text";
import { headObject } from "./r2";
import { LETTER_KINDS, type LetterKind } from "./validation";

export type Written = { subject: string | null; body: string };

/** The ad's text: kept with the job, or else from the pool of collected ads. */
export async function jobAd(job: { url: string; description: string | null }) {
  const ad =
    job.description ||
    (await db().poolJob.findUnique({ where: { url: job.url }, select: { description: true } }))?.description;
  return plainText(ad);
}

/** The newest letter of this kind for the job. Emails n8n wrote before letters existed count as written too. */
export async function writtenLetter(userId: string, jobId: string, kind: LetterKind): Promise<Written | null> {
  const letter = await db().letter.findFirst({
    where: { userId, jobId, kind, body: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { subject: true, body: true },
  });
  if (letter?.body) return { subject: letter.subject, body: letter.body };
  if (kind !== "email") return null;
  const draft = await db().application.findFirst({
    where: { jobId, body: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { subject: true, body: true },
  });
  return draft?.body ? { subject: draft.subject, body: draft.body } : null;
}

/** The kind being written right now, for a popup that was closed and opened again. */
export async function beingWritten(userId: string, jobId: string): Promise<LetterKind | null> {
  const letter = await db().letter.findFirst({
    where: { userId, jobId, body: null, createdAt: { gte: new Date(Date.now() - RESERVED_MS) } },
    orderBy: { createdAt: "desc" },
    select: { kind: true },
  });
  return LETTER_KINDS.find((kind) => kind === letter?.kind) ?? null;
}

/** "none": the search was made without a CV, or "Delete CV" removed it. "deleted": only the file is gone. */
export type CvState = "ready" | "reading" | "unreadable" | "deleted" | "none";

/** Whether letters can be written from a search's CV. `started` is false when n8n never began reading it. */
export async function searchCv(cvKey: string | null): Promise<{ state: CvState; text: string; started: boolean }> {
  if (!cvKey) return { state: "none", text: "", started: false };
  const profile = await db().cvProfile.findUnique({ where: { cvKey }, select: { status: true, cvText: true } });
  const started = profile !== null;
  if (profile?.cvText) return { state: "ready", text: profile.cvText, started };
  if (profile?.status === "failed") return { state: "unreadable", text: "", started };
  return { state: (await headObject(cvKey)) ? "reading" : "deleted", text: "", started };
}
