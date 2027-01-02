"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DailyEnd } from "@/lib/daily-end";

type State =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "loadError" }
  | { kind: "ready"; on: boolean; end: DailyEnd | null; busy: boolean; failed: boolean; saved: boolean };

const isEnd = (end: Partial<DailyEnd>): end is DailyEnd => end.date !== undefined;

const card = "rounded-2xl border border-steel bg-white p-8 shadow-soft sm:p-10";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const primary = `inline-flex rounded-full bg-navy px-5 py-2.5 font-semibold text-white hover:bg-navy-2 disabled:cursor-wait disabled:opacity-70 ${focusRing}`;
const secondary = `inline-flex rounded-full border border-navy bg-white px-5 py-2.5 font-medium text-navy hover:bg-glacier disabled:cursor-wait disabled:opacity-70 ${focusRing}`;

export function DailyEmails({ searchId }: { searchId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const url = `/api/searches/${encodeURIComponent(searchId)}/daily`;
  const resultsHref = `/results/${encodeURIComponent(searchId)}`;

  useEffect(() => {
    let live = true;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        if (!live) return;
        if (res.status === 404) return setState({ kind: "notFound" });
        if (!res.ok) throw new Error(String(res.status));
        const { on, ...end } = (await res.json()) as { on: boolean } & Partial<DailyEnd>;
        if (live) setState({ kind: "ready", on, end: isEnd(end) ? end : null, busy: false, failed: false, saved: false });
      })
      .catch(() => live && setState({ kind: "loadError" }));
    return () => {
      live = false;
    };
  }, [url]);

  async function turn(on: boolean) {
    setState((s) => (s.kind === "ready" ? { ...s, busy: true, failed: false } : s));
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on }),
      });
      // 409: the 30 days ran out while this page was open. The answer has the date.
      if (!res.ok && res.status !== 409) throw new Error(String(res.status));
      const end = (await res.json()) as Partial<DailyEnd>;
      setState({ kind: "ready", on, end: isEnd(end) ? end : null, busy: false, failed: false, saved: res.ok });
    } catch {
      setState((s) => (s.kind === "ready" ? { ...s, busy: false, failed: true } : s));
    }
  }

  if (state.kind === "loading") {
    return (
      <p role="status" className="text-ink">
        Loading…
      </p>
    );
  }

  if (state.kind === "notFound" || state.kind === "loadError") {
    return (
      <div className={card}>
        <h2 className="text-2xl font-semibold text-navy">
          {state.kind === "notFound" ? "We can’t find that search" : "Couldn’t load your settings"}
        </h2>
        <p className="mt-3 max-w-xl leading-relaxed text-ink">
          {state.kind === "notFound"
            ? "The link may be incomplete. Open it again from the bottom of your match email."
            : "Check your connection and reload the page."}
        </p>
      </div>
    );
  }

  const { on, end, busy, failed, saved } = state;
  if (end?.ended) {
    return (
      <div className={card}>
        <h2 className="text-2xl font-semibold text-navy">Daily emails have ended</h2>
        <p role="status" className="mt-3 max-w-xl leading-relaxed text-ink">
          Emails ended {end.date}, 30 days after your newest search. Your results page stays as it is. Search again to
          restart them.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/#search" className={primary}>
            Search again
          </Link>
          <Link href={resultsHref} className={secondary}>
            See your results
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className={card}>
      <h2 className="text-2xl font-semibold text-navy">{on ? "Stop daily emails?" : "Daily emails are off"}</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink">
        {on
          ? `${end ? `They end on ${end.date}. ` : ""}If you stop them now, your search no longer runs each morning. Your results page stays as it is.`
          : "Your search no longer runs each morning, and no match emails are sent. Your results page stays as it is. Running a new search turns them back on, for 30 days."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {on ? (
          <>
            <button type="button" disabled={busy} onClick={() => turn(false)} className={primary}>
              {busy ? "Stopping…" : "Stop daily emails"}
            </button>
            <Link href={resultsHref} className={secondary}>
              Keep them
            </Link>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => turn(true)} className={secondary}>
              {busy ? "Turning on…" : "Turn daily emails back on"}
            </button>
            <Link href={resultsHref} className={`rounded font-medium text-navy underline underline-offset-4 ${focusRing}`}>
              See your results
            </Link>
          </>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-4 font-medium text-danger">
          That didn’t save. Check your connection and try again.
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {saved ? (on ? "Daily emails are on." : "Daily emails are off.") : ""}
      </p>
    </div>
  );
}
