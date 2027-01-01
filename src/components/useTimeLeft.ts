"use client";

import { useEffect, useRef, useState } from "react";

const MINUTE_MS = 60_000;

/** "4 h 12 min", "12 min" */
function label(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE_MS));
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  return [h > 0 && `${h} h`, min > 0 && `${min} min`].filter(Boolean).join(" ");
}

/** Time until `resetsAt`, counted from the server's clock (`now`), not the device's. */
export function useTimeLeft({ resetsAt, now }: { resetsAt: string; now: string }, onReset?: () => void) {
  const total = Date.parse(resetsAt) - Date.parse(now);
  const [passed, setPassed] = useState({ total, ms: 0 });

  // When these numbers arrived, by this device's clock. Kept while the page is hidden or the device sleeps.
  const arrived = useRef<{ total: number; at: number } | null>(null);

  useEffect(() => {
    if (arrived.current?.total !== total) arrived.current = { total, at: Date.now() };
    const { at } = arrived.current;
    const check = () => {
      const ms = Date.now() - at;
      setPassed({ total, ms });
      // Asks again at every check until new numbers arrive: the first try may be before the connection is back.
      if (ms >= total) onReset?.();
    };
    const timer = setInterval(check, MINUTE_MS / 4);
    return () => clearInterval(timer);
  }, [total, onReset]);

  return label(total - (passed.total === total ? passed.ms : 0));
}
