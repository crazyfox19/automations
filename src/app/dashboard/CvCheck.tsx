"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAnnounce } from "@/components/Announcer";
import { useTimeLeft } from "@/components/useTimeLeft";
import type { Point } from "@/lib/cv-checker";
import type { Quota } from "@/lib/limits";
import { outlineButton } from "./styles";

const POLL_MS = 2_000;

export type Check = {
  result: { points: Point[]; ads: number; day: string; time: string; /** Of the CV a check would read now. */ current: boolean } | null;
  /** One is being made, started here or in another tab. */
  checking: boolean;
  /** There is a CV to check. */
  ready: boolean;
  /** It is the newest search's CV: none is saved. */
  fromSearch: boolean;
  /** Null for the owner. */
  quota: Quota | null;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Used({ quota, onReset }: { quota: Quota; onReset: () => void }) {
  const timeLeft = useTimeLeft(quota, onReset);
  return (
    <div id="check-used" className="mt-3 rounded-xl bg-glacier-2 px-4 py-3 text-[15px] leading-relaxed">
      <p className="font-semibold">That’s your {quota.limit} CV checks for today.</p>
      <p>You can check again after midnight, Lagos time, in {timeLeft}.</p>
    </div>
  );
}

export function CvCheck({ result, checking, ready, fromSearch, quota }: Check) {
  const router = useRouter();
  const say = useAnnounce();
  const refresh = useCallback(() => router.refresh(), [router]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = busy || checking;
  const used = quota !== null && quota.left === 0 && !running;

  // Started before this page was opened, or in another tab: look until it's there.
  const elsewhere = checking && !busy;
  useEffect(() => {
    if (!elsewhere) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [elsewhere, refresh]);

  const check = async () => {
    if (running || used) return;
    setBusy(true);
    setError(null);
    say("Checking your CV.");
    try {
      const res = await fetch("/api/cv-check", { method: "POST" });
      const answer = (await res.json()) as { points?: number; error?: string };
      if (answer.points !== undefined) {
        say(answer.points > 0 ? `Your CV check is ready: ${count(answer.points, "point", "points")}.` : "Your CV check is ready: nothing to add.");
      } else if (res.status !== 429) {
        setError(answer.error ?? "Something went wrong. Try again.");
      } else {
        // The fresh page data shows when there are more.
        say(answer.error ?? "");
      }
    } catch {
      // It may still finish: the page looks for it once it's loaded again.
      setError("We couldn’t reach the site. Check your connection and try again.");
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <div className="mt-5 border-t border-glacier pt-5">
      <h3 className="font-semibold">CV check</h3>
      <p className="mt-1 text-[15px] leading-relaxed">
        See what to add or change, compared with up to 10 job ads from your newest search.
        {ready && fromSearch && " It checks the CV from that search."}
      </p>
      {ready && (
        <button
          type="button"
          aria-disabled={running || used}
          aria-describedby={used ? "check-used" : undefined}
          onClick={check}
          className={`${outlineButton} mt-3 min-h-11 ${running ? "aria-disabled:cursor-wait" : "aria-disabled:cursor-not-allowed"} aria-disabled:opacity-70`}
        >
          {running ? "Checking your CV…" : result ? "Check again" : "Check my CV"}
          {!running && result && <span className="sr-only">: my CV</span>}
        </button>
      )}
      {used && <Used quota={quota} onReset={refresh} />}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {result && (
        <div className="mt-4">
          <p className="text-sm text-steel-deep">
            {result.day === "Today" ? "Checked today" : `Checked ${result.day}`} at {result.time}, against{" "}
            {count(result.ads, "job ad", "job ads")}.{!result.current && " For the CV you had before."}
          </p>
          {result.points.length === 0 ? (
            <p className="mt-2 text-[15px] leading-relaxed">Nothing to add: your CV already covers what these ads ask for.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-3">
              {result.points.map((point, i) => (
                <li key={i} className="rounded-xl bg-glacier px-4 py-3.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
                  <p className="font-semibold">{point.change}</p>
                  <p className="mt-1">{point.why}</p>
                  <p className="mt-2 inline-block rounded-full bg-white px-2.5 py-1 text-[13px] leading-4 font-semibold text-navy">
                    {point.ads} of {result.ads} ads {point.ads === 1 ? "asks" : "ask"} for it
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
