"use client";

import { Switch } from "@/components/Switch";
import { useDailyEmails } from "@/components/useDailyEmails";
import { card } from "./styles";

export function DailyEmail({ on: initial, email }: { on: boolean; email: string }) {
  const { on, state, turn } = useDailyEmails(initial);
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
          <Switch on={on} onClick={turn} busy={state === "busy"} labelledBy="daily-heading" describedBy="daily-about" />
        </div>
      </div>
      <p id="daily-about" className="mt-2 text-[15px] leading-relaxed [overflow-wrap:anywhere] sm:mt-3">
        Every morning at 7:00, new matches for your newest search go to {email}.
      </p>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          That didn’t save. Check your connection and try again.
        </p>
      )}
    </section>
  );
}
