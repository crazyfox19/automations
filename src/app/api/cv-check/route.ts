import { checkCvText } from "@/lib/cv-checker";
import { bestAds, checkInput, finishCheck } from "@/lib/cv-checks";
import { db } from "@/lib/db";
import { searchCv } from "@/lib/letters";
import { checkQuota, reserveCheck } from "@/lib/limits";
import { callN8n } from "@/lib/n8n";
import { getAccount } from "@/lib/session";
import { OR_WORD } from "@/lib/validation";

const CV_ERRORS = {
  none: "Add a CV first, so there is something to check.",
  deleted: "We couldn’t find this CV. Add it again.",
  unreadable: `We couldn’t read the text in this CV, so it can’t be checked. ${OR_WORD}`,
  reading: "We’re still reading your CV. Try again in a minute.",
};
const NO_ADS = "Run a search first, so your CV can be compared with real job ads.";
const SEARCHING = "Your search is still running. Try again in a minute.";
/** Runs take about 10 seconds, or up to a minute more when the CV is a picture; one still going after this has stopped (same as the dashboard). */
const SEARCH_LIMIT_MS = 150_000;

const sorry = (error: string, status = 409) => Response.json({ error }, { status });

// "Check my CV" on the dashboard: compares the person's CV with the ads of their newest search.
export async function POST() {
  const account = await getAccount();
  if (!account) return sorry("Sign in to check your CV.", 401);

  const { cvKey, newest } = await checkInput(account.id);
  const cv = await searchCv(cvKey);
  if (!cvKey || cv.state !== "ready") {
    // The reading that follows an upload may never have started; ask for it again.
    if (cv.state === "reading" && !cv.started) {
      await callN8n("cv-read", { cvKey }, 15_000).catch((error) => console.error("n8n cv-read failed", error));
    }
    return sorry(CV_ERRORS[cv.state === "ready" ? "none" : cv.state]);
  }
  const ads = newest ? await bestAds(newest.id) : [];
  if (!newest || ads.length === 0) {
    const running = newest && ["pending", "sent"].includes(newest.status) && Date.now() - newest.createdAt.getTime() < SEARCH_LIMIT_MS;
    return sorry(running ? SEARCHING : NO_ADS);
  }

  const reserved = await reserveCheck(account, cvKey);
  if (reserved.kind === "busy") return sorry("Your CV is being checked. Give it a few seconds.");
  if (reserved.kind === "limit") {
    return Response.json({ error: "That’s your 3 CV checks for today.", quota: reserved.quota }, { status: 429 });
  }

  try {
    const points = await checkCvText(cv.text, newest.roles, ads);
    if (!(await finishCheck(account.id, reserved.id, points, ads.length))) {
      return sorry("Your CV was deleted while it was being checked.");
    }
    return Response.json({ points: points.length, quota: await checkQuota(account) });
  } catch (error) {
    console.error("checking a CV failed", error instanceof Error ? error.message : error);
    // Gives the check back.
    await db().cvCheck.deleteMany({ where: { id: reserved.id, doneAt: null } });
    return sorry("We couldn’t check it this time. It didn’t use a check. Try again in a minute.", 502);
  }
}
