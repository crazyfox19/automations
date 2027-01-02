"use client";

import { Switch } from "@/components/Switch";
import { DAILY_FAILED } from "@/components/useDailyEmails";
import { useDaily } from "./DailyState";
import { card } from "./styles";

export function DailyEmail({ email }: { email: string }) {
  const { on, state: latest, from, press } = useDaily();
  // Presses on the search's row are answered there.
  const state = from === "card" ? latest : "idle";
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
          <Switch on={on} onClick={() => press("card")} busy={latest === "busy"} labelledBy="daily-heading" describedBy="daily-about" />
        </div>
      </div>
      <p id="daily-about" className="mt-2 text-[15px] leading-relaxed [overflow-wrap:anywhere] sm:mt-3">
        Every morning at 7:00, new matches for your newest search go to {email}.
      </p>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {DAILY_FAILED}
        </p>
      )}
    </section>
  );
}
