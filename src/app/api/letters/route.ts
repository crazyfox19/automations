import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeLetter } from "@/lib/letter-writer";
import { jobAd, searchCv, writtenLetter } from "@/lib/letters";
import { letterQuota, reserveLetter } from "@/lib/limits";
import { callN8n } from "@/lib/n8n";
import { getAccount } from "@/lib/session";
import { letterSchema, OR_WORD } from "@/lib/validation";

const SIGN_IN = "Sign in to write your application";
const CV_ERRORS = {
  none: "Writing an application needs your CV. Add it on your next search.",
  deleted: "The CV from this search was deleted.",
  unreadable: `We couldn’t read the CV from this search. ${OR_WORD}`,
  reading: "We’re still reading your CV. Try again in a minute.",
};

// Writes an application email or cover letter for a job in one of the person's own searches.
export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: SIGN_IN }, { status: 401 });

  const parsed = letterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a job and try again." }, { status: 400 });
  const { jobId, kind, again } = parsed.data;

  const job = await db().job.findUnique({
    where: { id: jobId },
    select: {
      title: true,
      company: true,
      location: true,
      reason: true,
      url: true,
      description: true,
      search: { select: { userId: true, name: true, cvKey: true } },
    },
  });
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  if (job.search.userId !== account.id) return NextResponse.json({ error: SIGN_IN }, { status: 403 });

  // One already written is free to open again.
  const existing = again ? null : await writtenLetter(account.id, jobId, kind);
  if (existing) return NextResponse.json({ letter: existing, quota: await letterQuota(account) });

  const cv = await searchCv(job.search.cvKey);
  if (cv.state !== "ready") {
    // The reading that follows an upload may never have started; ask for it again.
    if (cv.state === "reading" && !cv.started) {
      await callN8n("cv-read", { cvKey: job.search.cvKey }, 15_000).catch((error) => console.error("n8n cv-read failed", error));
    }
    return NextResponse.json({ error: CV_ERRORS[cv.state] }, { status: 409 });
  }

  const reserved = await reserveLetter(account, jobId, kind);
  if (reserved.kind === "busy") {
    return NextResponse.json({ error: "This one is being written. Give it a few seconds." }, { status: 409 });
  }
  if (reserved.kind === "limit") {
    return NextResponse.json({ error: "That’s your 5 letters for today.", quota: reserved.quota }, { status: 429 });
  }

  let letter;
  try {
    letter = await writeLetter({
      kind,
      name: job.search.name,
      email: account.email,
      cvText: cv.text,
      job: { ...job, description: (await jobAd(job)).slice(0, 8000) },
    });
    await db().letter.update({ where: { id: reserved.id }, data: letter });
  } catch (error) {
    console.error("writing a letter failed", error instanceof Error ? error.message : error);
    // Gives the letter back.
    await db().letter.deleteMany({ where: { id: reserved.id } });
    return NextResponse.json(
      { error: "We couldn’t write it this time. It didn’t use a letter. Try again in a minute." },
      { status: 502 },
    );
  }
  return NextResponse.json({ letter, quota: await letterQuota(account) });
}
