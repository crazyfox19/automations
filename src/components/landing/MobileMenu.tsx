"use client";

import { useEffect, useRef } from "react";
import { focusOnDark } from "./shared";

/**
 * The phone menu. A plain <details>, so it opens without scripts; with them it also closes
 * when a link is chosen, on Escape (focus returns to the toggle), and on a tap outside it.
 */
export function MobileMenu({ items }: { items: readonly { href: string; label: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || !el!.open) return;
      el!.open = false;
      el!.querySelector("summary")?.focus();
    }
    function onPointer(e: PointerEvent) {
      if (el!.open && !el!.contains(e.target as Node)) el!.open = false;
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <details ref={menu} className="group relative">
      <summary
        className={`flex min-h-11 cursor-pointer list-none items-center rounded px-1 text-[15px] [&::-webkit-details-marker]:hidden ${focusOnDark}`}
      >
        <span className="group-open:hidden">Menu</span>
        <span className="hidden group-open:inline">Close</span>
      </summary>
      <div className="absolute right-0 z-20 mt-2 flex w-56 flex-col rounded-2xl bg-white p-2 text-ink shadow-lift">
        {items.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={() => {
              if (menu.current) menu.current.open = false;
            }}
            className="rounded-xl px-4 py-3 text-base hover:bg-glacier focus-visible:outline-2 focus-visible:outline-navy"
          >
            {item.label}
          </a>
        ))}
      </div>
    </details>
  );
}
