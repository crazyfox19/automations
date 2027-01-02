"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** The daily email switch of the dashboard and Settings. It saves at once. */
export function useDailyEmails(initial: boolean) {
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
    if (state === "busy") return;
    const next = !on;
    setOn(next);
    setState("busy");
    try {
      const res = await fetch("/api/account/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on: next }),
      });
      // The session ended since this page opened: the new page data shows it.
      if (res.status === 401) {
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

  return { on, state, turn };
}
