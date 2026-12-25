"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Uneven gaps read as one gesture rather than a metronome.
const STAGGER_MS = [0, 70, 150, 240, 320, 410, 480, 560];

/**
 * Shows each [data-reveal] part inside it once, as it scrolls into view, in document order.
 * Without scripts, or with reduced motion, everything is simply visible (see globals.css).
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const parts = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]"));

    if (!("IntersectionObserver" in window)) {
      parts.forEach((p) => p.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        // Parts that arrive together are staggered among themselves, in reading order.
        const arriving = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => parts.indexOf(a) - parts.indexOf(b));
        arriving.forEach((part, i) => {
          part.style.setProperty("--reveal-delay", `${STAGGER_MS[Math.min(i, STAGGER_MS.length - 1)]}ms`);
          part.classList.add("is-in");
          io.unobserve(part);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    parts.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
