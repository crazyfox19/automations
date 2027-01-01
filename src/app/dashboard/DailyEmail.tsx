"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { card, focusRing } from "./styles";

/** Saves at once. Without a CV the daily run has nothing to match, so it stays off until the next search. */
export function DailyEmail({ on: initial, needsCv, email }: { on: boolean; needsCv: boolean; email: string }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  // Newer page data wins: a new search turns the email back on, and another tab may have changed it.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setOn(initial);
  }

  const turn = async () => {
    const next = !on;
    setOn(next);
    setState("busy");
    try {
      const res = await fetch("/api/account/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on: next }),
      });
      // The CV was deleted, or the session ended, since this page opened: the new page data shows which.
      if (res.status === 409 || res.status === 401) {
        setOn(!next);
        setState("idle");
        return router.refresh();
      }
      if (!res.ok) throw new Error(String(res.status));
      setState("saved");
      // Updates "Emails daily at 7:00" on the newest search.
      router.refresh();
    } catch {
      setOn(!next);
      setState("failed");
    }
  };

  return (
    <section aria-labelledby="daily-heading" className={`${card} p-5 sm:p-7`}>
      <div className="flex items-center justify-between gap-4">
        <h2 id="daily-heading" className="text-lg font-semibold sm:text-xl">
          Daily email
        </h2>
        <div className="flex items-center gap-3">
          <span aria-live="polite" className="text-sm text-steel-deep">
            {state === "saved" ? "Saved" : ""}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-labelledby="daily-heading"
            aria-describedby="daily-about"
            disabled={needsCv || state === "busy"}
            onClick={turn}
            className={`relative inline-flex h-[1.875rem] w-[3.25rem] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 disabled:cursor-not-allowed ${on ? "bg-navy" : "bg-glacier-3"} ${focusRing}`}
          >
            <span
              aria-hidden
              className={`inline-block size-6 rounded-full bg-white transition-transform duration-200 ease-out motion-reduce:transition-none ${on ? "translate-x-[22px]" : "translate-x-0"}`}
            />
          </button>
        </div>
      </div>
      <p id="daily-about" className="mt-2 text-[15px] leading-relaxed [overflow-wrap:anywhere] sm:mt-3">
        {needsCv
          ? "Your daily email needs a CV. It turns back on with your next search."
          : `Every morning at 7:00, new matches for your newest search go to ${email}.`}
      </p>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          That didn’t save. Check your connection and try again.
        </p>
      )}
    </section>
  );
}
