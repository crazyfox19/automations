"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A modal dialog over a navy scrim: centred on wide screens, and a sheet from the bottom on phones when `sheet` is
 * set. Escape and a click on the scrim close it, and the browser puts focus back on the button that opened it.
 * Render it only while it is open.
 */
export function Dialog({
  labelledBy,
  describedBy,
  onClose,
  className,
  sheet = false,
  children,
}: {
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  className: string;
  sheet?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedScrim = useRef(false);

  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    // The page behind must not scroll.
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
      el.close();
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Closes on the click, not the press, or the browser would take the focus away again. The press must start on
      // the scrim too, so selecting text and letting go outside doesn't close it.
      onMouseDown={(e) => {
        pressedScrim.current = e.target === ref.current;
      }}
      onClick={(e) => {
        if (pressedScrim.current && e.target === ref.current) onClose();
      }}
      className={`m-auto overflow-hidden bg-white p-0 text-ink shadow-lift backdrop:bg-navy/60 ${sheet ? "max-sm:mx-0 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none" : ""} ${className}`}
    >
      {children}
    </dialog>
  );
}
