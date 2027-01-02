"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Switch } from "@/components/Switch";
import { DAILY_FAILED, useDailyEmails } from "@/components/useDailyEmails";
import { useAnnounce } from "@/components/Announcer";
import type { DailyEnd } from "@/lib/daily-end";
import { link } from "./styles";

type Props = { on: boolean; email: string; newest: { id: string; end: DailyEnd } | null };

/** The dashboard's daily email switch, here with its state in words. Off and locked while there is no search to run. */
export function DailyMatches({ on: initial, email, newest }: Props) {
  const { on: saved, state, turn } = useDailyEmails(initial, newest?.id);
  const ended = newest?.end.ended ?? false;
  const on = saved && !ended;
  const say = useAnnounce();
  useEffect(() => {
    if (state === "saved") say("Saved");
    if (state === "failed") say(DAILY_FAILED);
  }, [state, say]);
  return (
    <>
      <div className="mt-4 flex items-start justify-between gap-4 sm:items-center sm:gap-8">
        <div className="min-w-0">
          <h3 id="daily-heading" className="font-semibold">
            Daily matches
          </h3>
          <p id="daily-about" className="mt-1 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
            {!newest && "Your daily email starts with your first search."}
            {newest && !ended && `Every morning at 7:00, Lagos time, until ${newest.end.date}, new matches for your newest search go to ${email}.`}
            {newest && ended && (
              <>
                Emails ended {newest.end.date}, 30 days after your newest search.{" "}
                <Link href={`/?from=${newest.id}#search`} className={link}>
                  Search again
                </Link>{" "}
                to restart them.
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {state === "saved" && <span className="text-sm text-steel-deep">Saved</span>}
          {/* The switch itself tells a screen reader whether it is on. */}
          <span aria-hidden className="text-[15px] font-medium">
            {on ? "On" : "Off"}
          </span>
          <Switch on={on} onClick={() => turn()} busy={state === "busy"} locked={!newest || ended} labelledBy="daily-heading" describedBy="daily-about" />
        </div>
      </div>
      {state === "failed" && <p className="mt-2 text-sm font-medium text-danger">{DAILY_FAILED}</p>}
    </>
  );
}
