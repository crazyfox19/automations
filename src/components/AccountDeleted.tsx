"use client";

import { useEffect, useRef } from "react";

/** Shown on the home page after "Delete my account". Takes the focus, so a screen reader reads it first. */
export function AccountDeleted() {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    line.current?.focus();
    // A reload, or a copied link, shouldn't say it again.
    window.history.replaceState(null, "", "/");
  }, []);
  return (
    <p ref={line} tabIndex={-1} role="status" className="bg-lemon px-4 py-3.5 text-center font-semibold text-navy outline-none sm:px-8">
      Your account is deleted.
    </p>
  );
}
