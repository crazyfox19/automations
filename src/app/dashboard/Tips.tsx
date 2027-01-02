"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useAnnounce } from "@/components/Announcer";
import { useTimeLeft } from "@/components/useTimeLeft";
import { TIPS } from "@/lib/tips";
import { hideTips, showTips } from "./actions";
import { card, outlineButton, textButton } from "./styles";

const FAILED = "That didn’t work. Check your connection and try again.";

/** Set by "Show tips", so the card that then appears takes the focus from the button that goes away. */
let focusCard = false;

/** `today`: the day's tip, by its place in TIPS. `until`: when the next day starts, by the server's clock. */
export function TipCard({ today, until }: { today: number; until: { resetsAt: string; now: string } }) {
  const router = useRouter();
  const say = useAnnounce();
  const heading = useRef<HTMLHeadingElement>(null);
  const [shown, setShown] = useState({ today, tip: today });
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  useTimeLeft(until, useCallback(() => router.refresh(), [router]));
  // A new day starts again from its own tip.
  if (shown.today !== today) setShown({ today, tip: today });

  useEffect(() => {
    if (focusCard) heading.current?.focus();
    focusCard = false;
  }, []);

  const hide = () => {
    if (busy) return;
    setFailed(false);
    start(async () => {
      try {
        await hideTips();
        document.getElementById("past-heading")?.focus();
        say("Tips hidden. Show tips is at the bottom of this page.");
      } catch {
        setFailed(true);
      }
    });
  };

  const tip = TIPS[shown.tip];
  return (
    <section aria-labelledby="tip-heading" className={`${card} order-first p-5 sm:p-7`}>
      <h2 id="tip-heading" ref={heading} tabIndex={-1} className="rounded text-lg font-semibold focus:outline-none sm:text-xl">
        Tip of the day
      </h2>
      <div aria-live="polite" className="mt-2 sm:mt-3">
        <p className="text-sm text-steel-deep">{tip.about}</p>
        <p className="mt-0.5 max-w-[42rem] text-[15px] leading-relaxed">{tip.text}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setShown({ today, tip: (shown.tip + 1) % TIPS.length })}
          className={`${outlineButton} min-h-11`}
        >
          Another tip
        </button>
        <button type="button" aria-disabled={busy} onClick={hide} className={`${textButton} min-h-11 aria-disabled:cursor-wait`}>
          Hide tips
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {FAILED}
        </p>
      )}
    </section>
  );
}

export function ShowTips() {
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const show = () => {
    if (busy) return;
    setFailed(false);
    start(async () => {
      focusCard = true;
      try {
        await showTips();
      } catch {
        focusCard = false;
        setFailed(true);
      }
    });
  };
  return (
    <div className="mt-5">
      <button type="button" aria-disabled={busy} onClick={show} className={`${textButton} min-h-11 aria-disabled:cursor-wait`}>
        Show tips
      </button>
      {failed && (
        <p role="alert" className="text-sm font-medium text-danger">
          {FAILED}
        </p>
      )}
    </div>
  );
}
