"use client";

import { useEffect } from "react";
import { Switch } from "@/components/Switch";
import { useDailyEmails } from "@/components/useDailyEmails";
import { useAnnounce } from "./Announcer";

const FAILED = "That didn’t save. Check your connection and try again.";

/** The dashboard's daily email switch, here with its state in words. Off and locked until there is a search to run. */
export function DailyMatches({ on: initial, email, hasSearch }: { on: boolean; email: string; hasSearch: boolean }) {
  const { on, state, turn } = useDailyEmails(initial);
  const say = useAnnounce();
  useEffect(() => {
    if (state === "saved") say("Saved");
    if (state === "failed") say(FAILED);
  }, [state, say]);
  return (
    <>
      <div className="mt-4 flex items-start justify-between gap-4 sm:items-center sm:gap-8">
        <div className="min-w-0">
          <h3 id="daily-heading" className="font-semibold">
            Daily matches
          </h3>
          <p id="daily-about" className="mt-1 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
            {hasSearch
              ? `Every morning at 7:00, Lagos time, new matches for your newest search go to ${email}.`
              : "Your daily email starts with your first search."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {state === "saved" && <span className="text-sm text-steel-deep">Saved</span>}
          {/* The switch itself tells a screen reader whether it is on. */}
          <span aria-hidden className="text-[15px] font-medium">
            {on ? "On" : "Off"}
          </span>
          <Switch on={on} onClick={turn} busy={state === "busy"} disabled={!hasSearch} labelledBy="daily-heading" describedBy="daily-about" />
        </div>
      </div>
      {state === "failed" && <p className="mt-2 text-sm font-medium text-danger">{FAILED}</p>}
    </>
  );
}
