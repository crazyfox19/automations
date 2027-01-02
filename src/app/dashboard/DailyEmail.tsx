"use client";

import Link from "next/link";
import { Switch } from "@/components/Switch";
import { DAILY_FAILED } from "@/components/useDailyEmails";
import { useDaily } from "./DailyState";
import { card, focusRing } from "./styles";

export function DailyEmail({ email, searchId }: { email: string; searchId: string }) {
  const { on, end, state: latest, from, press } = useDaily();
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
          <Switch
            on={on && !end?.ended}
            locked={end?.ended}
            onClick={() => press("card")}
            busy={latest === "busy"}
            labelledBy="daily-heading"
            describedBy="daily-about"
          />
        </div>
      </div>
      <p id="daily-about" className="mt-2 text-[15px] leading-relaxed [overflow-wrap:anywhere] sm:mt-3">
        {end?.ended ? (
          <>
            Emails ended {end.date}, 30 days after your newest search.{" "}
            <Link href={`/?from=${searchId}#search`} className={`rounded font-semibold text-navy underline underline-offset-4 ${focusRing}`}>
              Search again
            </Link>{" "}
            to restart them.
          </>
        ) : (
          `Every morning at 7:00 until ${end?.date}, new matches for your newest search go to ${email}.`
        )}
      </p>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {DAILY_FAILED}
        </p>
      )}
    </section>
  );
}
