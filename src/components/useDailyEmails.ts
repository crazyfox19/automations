"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export const DAILY_FAILED = "That didn’t save. Check your connection and try again.";

/** What a press led to. "newer": the search sent is no longer the newest. "ended": its 30 days are over. "gone": signed out since the page opened. */
export type Turned = "saved" | "failed" | "newer" | "ended" | "gone" | "busy";

/**
 * The daily email setting, for the switch on the dashboard and in Settings and the button on the newest search's row.
 * It saves at once. `searchId` is the newest search the page was made with.
 */
export function useDailyEmails(initial: boolean, searchId?: string) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  // Newer page data wins: a new search turns the email back on, and another tab may have changed it.
  const page = `${searchId} ${initial}`;
  const [seen, setSeen] = useState(page);
  if (seen !== page) {
    setSeen(page);
    setOn(initial);
  }

  // Another tab, or the link in an email, may have changed it while this one was in the background.
  const busy = state === "busy";
  useEffect(() => {
    if (busy) return;
    const look = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [busy, router]);

  /** `forSearch`: change it only if this is still the newest search. */
  const turn = async (forSearch?: string): Promise<Turned> => {
    if (busy) return "busy";
    const next = !on;
    setOn(next);
    setState("busy");
    try {
      const res = await fetch("/api/account/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on: next, searchId: forSearch }),
      });
      // The session ended, a newer search was made or the 30 days ran out, since this page opened: the new page data shows it.
      if (res.status === 401 || res.status === 409) {
        setOn(!next);
        setState("idle");
        router.refresh();
        if (res.status === 401) return "gone";
        return (await res.json().catch(() => null))?.ended ? "ended" : "newer";
      }
      if (!res.ok) throw new Error(String(res.status));
      setState("saved");
      // Updates everything else on the page that shows it, and the pages opened before.
      router.refresh();
      return "saved";
    } catch {
      setOn(!next);
      setState("failed");
      return "failed";
    }
  };

  return { on, state, turn };
}
