import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Announcer } from "@/components/Announcer";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { hasAnyCv, savedCv } from "@/lib/account-cv";
import { checkInput, lastCheck, type CheckResult } from "@/lib/cv-checks";
import { dailyEnd } from "@/lib/daily-end";
import { dayAndTime, shortDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { checkQuota, lagosDay, letterQuota, searchQuota } from "@/lib/limits";
import { getAccount, type Account } from "@/lib/session";
import { HIDE_TIPS, tipOfDay } from "@/lib/tips";
import { MIN_SCORE } from "@/lib/validation";
import { CvCheck } from "./CvCheck";
import { DailyEmail } from "./DailyEmail";
import { DailyState } from "./DailyState";
import { LeftToday } from "./LeftToday";
import { PastSearches, type PastSearch } from "./PastSearches";
import { ShowTips, TipCard } from "./Tips";
import { YourCv, type CvFacts } from "./YourCv";

export const metadata: Metadata = {
  title: "Your dashboard · Job Search",
  robots: { index: false },
};

/** Enough for months of searches; the newest ones matter. */
const MAX_LISTED = 50;
/** Runs take about 10 seconds, or up to a minute more when the CV is a picture; one still going after this has stopped (same as the results page). */
const SEARCH_LIMIT_MS = 150_000;
/** Reading a CV takes a few seconds, or up to a minute when it is a picture; after this it didn't happen, and the next search reads it. */
const READ_LIMIT_MS = 120_000;

const LEVELS: Record<string, string> = { entry: "Entry-level", mid: "Mid-level", senior: "Senior", lead: "Lead" };
const countries = new Intl.DisplayNames("en", { type: "region" });

function countryName(code: string | null) {
  if (!code) return null;
  try {
    return countries.of(code) ?? null;
  } catch {
    return null;
  }
}

async function loadSearches(account: Account) {
  const [searches, total] = await Promise.all([
    db().search.findMany({
      where: { userId: account.id },
      orderBy: { createdAt: "desc" },
      take: MAX_LISTED,
      select: {
        id: true,
        roles: true,
        extraRoles: true,
        locations: true,
        remoteOnly: true,
        dailyEmails: true,
        status: true,
        createdAt: true,
      },
    }),
    db().search.count({ where: { userId: account.id } }),
  ]);
  const scores = await db().job.groupBy({
    by: ["searchId"],
    where: { searchId: { in: searches.map((s) => s.id) }, score: { gte: MIN_SCORE } },
    _count: true,
    _max: { score: true },
  });
  const byId = new Map(scores.map((s) => [s.searchId, s]));
  const now = new Date();
  const rows: PastSearch[] = searches.map((s, i) => {
    const found = byId.get(s.id);
    const unfinished = ["pending", "sent"].includes(s.status);
    const running = unfinished && now.getTime() - s.createdAt.getTime() < SEARCH_LIMIT_MS;
    return {
      id: s.id,
      ...dayAndTime(s.createdAt, now),
      roles: s.roles,
      extraRoles: s.extraRoles,
      places: s.locations,
      remoteOnly: s.remoteOnly,
      newest: i === 0,
      matches: found?._count ?? 0,
      best: found?._max.score ?? null,
      state: running ? "running" : (unfinished && !found) || ["failed", "no_cv_text"].includes(s.status) ? "failed" : "done",
    };
  });
  return { rows, total, newest: searches[0] ?? null };
}

/** What was read from the saved CV, in words. */
async function cvFacts(userId: string): Promise<CvFacts> {
  const user = await db().user.findUnique({ where: { id: userId }, select: { cvKey: true, cvSavedAt: true } });
  const profile = user?.cvKey ? await db().cvProfile.findUnique({ where: { cvKey: user.cvKey } }) : null;
  if (!profile || profile.status === "reading") {
    const waited = Date.now() - (user?.cvSavedAt?.getTime() ?? 0);
    return { status: waited < READ_LIMIT_MS ? "reading" : "unread", read: "", titles: [] };
  }
  if (profile.status === "failed") return { status: "failed", read: "", titles: [] };
  const country = countryName(profile.country);
  const read = [
    profile.level && LEVELS[profile.level],
    profile.years !== null && `${profile.years} ${profile.years === 1 ? "year" : "years"}`,
    country && `lives in ${country}`,
  ];
  return { status: "ready", read: read.filter(Boolean).join(" · "), titles: profile.roles };
}

/** The result without its CV's key, which stays on the server. */
const shownResult = ({ cvKey, ...result }: CheckResult, now: string | null) => ({ ...result, current: cvKey === now });

async function Dashboard() {
  const account = await getAccount();
  if (!account) redirect("/sign-in");

  // By value: right after "Show tips" deletes the cookie, it is still listed, but empty.
  const hideTips = (await cookies()).get(HIDE_TIPS)?.value === "1";
  const [{ rows, total, newest }, cv, anyCv, facts, searches, letters, checks, check, input] = await Promise.all([
    loadSearches(account),
    savedCv(account.id),
    hasAnyCv(account.id),
    cvFacts(account.id),
    searchQuota(account),
    letterQuota(account),
    checkQuota(account),
    lastCheck(account.id),
    checkInput(account.id),
  ]);

  const now = new Date();
  const today = lagosDay(now);

  return (
    <Announcer>
      <DailyState on={newest?.dailyEmails ?? false} end={newest && dailyEnd(newest.createdAt)} searchId={newest?.id}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_27.5rem] lg:items-start lg:gap-8">
          <div className="contents lg:flex lg:flex-col lg:gap-5">
            {!hideTips && (
              <TipCard today={tipOfDay(today.start)} until={{ resetsAt: today.end.toISOString(), now: now.toISOString() }} />
            )}
            <div className="order-4 lg:order-none lg:not-first:mt-3">
              <PastSearches searches={rows} total={total} />
            </div>
            {newest && (
              <div className="order-3 lg:order-none">
                <DailyEmail email={account.email} searchId={newest.id} />
              </div>
            )}
          </div>
          <div className="contents lg:flex lg:flex-col lg:gap-6">
            <div className="order-2">
              <YourCv
                cv={cv && { name: cv.name, size: cv.size, savedOn: shortDate(cv.savedAt), savedAt: cv.savedAt.toISOString() }}
                canDelete={anyCv}
                newestHasNoPlace={newest !== null && newest.locations.length === 0}
                facts={facts}
                hasCheck={check.result !== null}
              >
                {(input.cvKey || check.result) && (
                  <CvCheck
                    result={check.result && shownResult(check.result, input.cvKey)}
                    checking={check.checking}
                    ready={input.cvKey !== null}
                    fromSearch={!input.saved}
                    quota={checks}
                  />
                )}
              </YourCv>
            </div>
            {searches && letters && checks && (
              <div className="order-1 lg:order-3">
                <LeftToday searches={searches} letters={letters} checks={checks} />
              </div>
            )}
          </div>
        </div>
        {hideTips && <ShowTips />}
      </DailyState>
    </Announcer>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Your dashboard" intro="Your past searches, the CV you saved, and what’s left today." />
      <main className="flex-1 bg-glacier">
        <div className="mx-auto max-w-[90rem] px-4 pt-6 pb-16 sm:px-8 sm:pt-12 sm:pb-24">
          <Suspense fallback={<p role="status" className="text-ink">Loading your dashboard…</p>}>
            <Dashboard />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
