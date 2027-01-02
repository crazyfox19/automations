"use client";

import type { MouseEvent } from "react";
import { focusOnLight, lemonButton } from "./shared";

const FIELDS = [
  { field: "jobs", label: "Jobs you want", example: "Software Engineer", width: "wide:flex-[1.45]" },
  { field: "where", label: "Where", example: "Anywhere", width: "wide:flex-1" },
] as const;

/** Scrolls to a field of the real form below and opens it. */
function openField(e: MouseEvent<HTMLAnchorElement>, field: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  // Only this page: Next keeps the last few pages in the document, hidden.
  const page = e.currentTarget.closest("main");
  const find = () => page?.querySelector<HTMLElement>(`[data-search-field="${field}"]`);
  const control = find();
  // Before sign-in the form is locked, so the link goes to the top of it, where the Google button is.
  if (!control || control.closest("[inert]")) return;
  e.preventDefault();
  control.focus({ preventScroll: true });
  control.click();
  // Opening a field moves the page a little by itself. This comes after, so it decides where the page stops.
  requestAnimationFrame(() => find()?.scrollIntoView({ block: "start" }));
}

/** The search bar at the top: a shortcut to the form, made of links, so it also works before scripts load. */
export function SearchBar({ className = "" }: { className?: string }) {
  return (
    <div
      role="group"
      aria-label="Start a search"
      className={`flex flex-col gap-2 rounded-3xl bg-white p-2.5 shadow-[0_24px_50px_-20px_rgb(11_31_58/0.28)] wide:flex-row ${className}`}
    >
      {FIELDS.map(({ field, label, example, width }) => (
        <a
          key={field}
          href="#search"
          onClick={(e) => openField(e, field)}
          className={`block min-w-0 rounded-2xl px-3 py-2 text-sm leading-[1.55] text-steel-deep transition-colors duration-200 hover:bg-field ${width} ${focusOnLight}`}
        >
          {label}
          <span className="sr-only">, for example </span>
          <span className="block py-0.5 text-[1.0625rem] leading-[1.3] font-medium text-navy">{example}</span>
        </a>
      ))}
      <a href="#search" className={`${lemonButton} ${focusOnLight}`}>
        Search jobs
      </a>
    </div>
  );
}
