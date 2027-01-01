import { NextResponse } from "next/server";
import { z } from "zod";
import { savedCv, savedCvKey } from "@/lib/account-cv";
import { gmailAccount } from "@/lib/apply-email";
import { db } from "@/lib/db";
import { beingWritten, jobAd, searchCv, writtenLetter } from "@/lib/letters";
import { letterQuota } from "@/lib/limits";
import { firstLines } from "@/lib/plain-text";
import { getAccount } from "@/lib/session";

/** What the apply popup shows. Anyone with the results link gets the ad; only the search's owner gets `mine`. */
export async function GET(_request: Request, { params }: RouteContext<"/api/jobs/[jobId]">) {
  const { jobId } = await params;
  const job = z.uuid().safeParse(jobId).success
    ? await db().job.findUnique({
        where: { id: jobId },
        select: { url: true, description: true, search: { select: { userId: true, cvKey: true } } },
      })
    : null;
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });

  const [about, account] = await Promise.all([jobAd(job), getAccount()]);
  const owner = account !== null && job.search.userId === account.id ? account : null;
  return NextResponse.json(
    { about: firstLines(about), signedIn: account !== null, mine: owner && (await forOwner(owner)) },
    { headers: { "Cache-Control": "no-store" } },
  );

  async function forOwner(person: NonNullable<typeof account>) {
    const { cvKey } = job!.search;
    const [email, letter, writing, quota, saved, savedKey, cv] = await Promise.all([
      writtenLetter(person.id, jobId, "email"),
      writtenLetter(person.id, jobId, "letter"),
      beingWritten(person.id, jobId),
      letterQuota(person),
      savedCv(person.id),
      savedCvKey(person.id),
      searchCv(cvKey),
    ]);
    return {
      letters: { email, letter },
      writing,
      quota,
      // Named only when this search used the CV saved on the account.
      cvName: saved && savedKey === cvKey ? saved.name : null,
      cv: cv.state,
      gmailAccount: gmailAccount(person.email),
    };
  }
}
