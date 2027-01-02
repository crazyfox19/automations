"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { focusOnDark } from "@/components/landing/shared";
import { initials } from "@/lib/initials";

/** The signed-in person's button in the header, and its menu. Escape or a click elsewhere closes it. */
export function AccountMenu({ name, email, onPale = false }: { name: string; email: string; onPale?: boolean }) {
  const [open, setOpen] = useState(false);
  const [signOut, setSignOut] = useState<"idle" | "busy" | "failed">("idle");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const shownName = name.trim() || email;

  // Keeps someone who visits signed in: this renews the session and its cookie when they are a day old.
  useEffect(() => {
    void fetch("/api/auth/get-session", { cache: "no-store" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const leave = async () => {
    setSignOut("busy");
    try {
      const res = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error(String(res.status));
      // A full load, so nothing of the account stays in the page.
      window.location.reload();
    } catch {
      setSignOut("failed");
    }
  };

  const item = "block w-full rounded-xl px-3 py-2.5 text-left text-[15px] font-medium text-ink hover:bg-glacier focus-visible:outline-2 focus-visible:outline-navy";

  return (
    <div
      ref={box}
      className="sm:relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account: ${shownName}`}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-10 items-center gap-2.5 rounded-full border border-steel-deep bg-navy-2 pr-3.5 pl-[3px] text-[15px] text-white transition-colors hover:border-steel ${focusOnDark} ${onPale ? "wide:focus-visible:outline-navy" : ""}`}
      >
        <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-lemon text-[13px] font-bold text-navy">
          {initials(shownName)}
        </span>
        <span aria-hidden className="hidden max-w-32 truncate sm:inline">{shownName.split(/\s+/)[0]}</span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className={`size-3 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      <div
        id={menuId}
        hidden={!open}
        className="absolute right-4 left-4 z-30 mt-3 rounded-2xl bg-white p-2 text-ink shadow-lift sm:right-0 sm:left-auto sm:w-72"
      >
        <div className="px-3 pt-2 pb-2.5">
          <p className="text-[15px] font-semibold [overflow-wrap:anywhere]">{shownName}</p>
          <p className="text-sm text-steel-deep [overflow-wrap:anywhere]">{email}</p>
        </div>
        <Link href="/dashboard" onClick={() => setOpen(false)} className={item}>
          <span className="block font-semibold">Dashboard</span>
          <span className="block text-sm font-normal text-steel-deep">Past searches and your CV</span>
        </Link>
        <Link href="/settings" onClick={() => setOpen(false)} className={item}>
          <span className="block font-semibold">Settings</span>
          <span className="block text-sm font-normal text-steel-deep">Account, devices, emails and your data</span>
        </Link>
        <button type="button" onClick={leave} disabled={signOut === "busy"} className={`${item} disabled:cursor-wait`}>
          Sign out
        </button>
        {signOut === "failed" && (
          <p role="alert" className="px-3 pb-2 text-sm font-medium text-danger">
            That didn’t work. Check your connection and try again.
          </p>
        )}
      </div>
    </div>
  );
}
