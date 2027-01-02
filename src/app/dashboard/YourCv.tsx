"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Dialog } from "@/components/Dialog";
import { checkCv, formatSize, uploadCv } from "@/lib/cv-upload";
import { card, focusRing, outlineButton, textButton } from "./styles";

/**
 * What was read from the saved CV. "reading" until n8n has read it, a few seconds after the upload; "unread" when
 * that didn't happen.
 */
export type CvFacts = { status: "reading" | "unread" | "ready" | "failed"; read: string; titles: string[] };

const POLL_MS = 2_000;
const MAX_POLLS = 35;

export function YourCv({
  cv,
  canDelete,
  newestHasNoPlace,
  facts,
  hasCheck,
  children,
}: {
  cv: { name: string; size: number; savedOn: string; savedAt: string } | null;
  /** There is a CV saved, on one of their searches, or only uploaded. */
  canDelete: boolean;
  /** The search the 7:00 email runs was made for anywhere in the world. */
  newestHasNoPlace: boolean;
  facts: CvFacts;
  /** There is a CV check result, which goes with the CV. */
  hasCheck: boolean;
  /** The CV check. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const polls = useRef(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // Changes with each saved file, so a replaced CV is waited for anew.
  const reading = cv && facts.status === "reading" ? cv.savedAt : null;

  useEffect(() => {
    if (!reading) return;
    polls.current = 0;
    const timer = setInterval(() => {
      if (++polls.current > MAX_POLLS) return clearInterval(timer);
      router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reading, router]);

  const openDelete = (e: MouseEvent<HTMLButtonElement>) => {
    // Safari doesn't focus a clicked button, and the dialog gives focus back to what had it.
    e.currentTarget.focus();
    setAsking(true);
  };

  const take = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError(null);
    const checked = await checkCv(file);
    if ("error" in checked) return setError(checked.error);
    try {
      setBusy("Uploading…");
      const cvKey = await uploadCv(file, checked.type, (pct) => setBusy(`Uploading… ${pct}%`));
      const post = (url: string, body: object) =>
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setBusy("Saving…");
      const res = await post("/api/account/cv", { cvKey, cvName: file.name });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Your CV could not be saved. Try again.");
      // The next search reads the CV itself if this call fails.
      await post("/api/cv-read", { cvKey }).catch(() => {});
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your CV could not be saved. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="cv-heading" className={`${card} p-5 sm:p-7`}>
      <h2 id="cv-heading" className="text-lg font-semibold sm:text-xl">
        Your CV
      </h2>
      {cv ? (
        <>
          <div className="mt-3 flex items-center gap-3.5 sm:mt-4">
            <span aria-hidden className="flex h-12 w-10 shrink-0 items-center justify-center rounded-lg bg-glacier-2 text-xs font-bold text-navy sm:h-[3.25rem] sm:w-11">
              {cv.name.toLowerCase().endsWith(".docx") ? "DOCX" : "PDF"}
            </span>
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{cv.name}</p>
              <p className="text-sm text-steel-deep">
                Saved {cv.savedOn} · {cv.name.toLowerCase().endsWith(".docx") ? "DOCX" : "PDF"}, {formatSize(cv.size)}
              </p>
            </div>
          </div>
          <div aria-live="polite" className="mt-4 sm:mt-5">
            {facts.status === "reading" && <p className="text-[15px] text-steel-deep">Reading your CV…</p>}
            {facts.status === "unread" && (
              <p className="text-[15px] text-steel-deep">We haven’t read this CV yet. Your next search reads it.</p>
            )}
            {facts.status === "failed" && (
              <p className="text-[15px] leading-relaxed">
                We couldn’t read this file. Save your CV as a PDF from Word or Google Docs, so its text can be selected, then replace it.
              </p>
            )}
            {facts.read && (
              <>
                <h3 className="text-sm font-semibold">Read from it</h3>
                <p className="text-[15px]">{facts.read}</p>
              </>
            )}
            {facts.titles.length > 0 && (
              <>
                <h3 className="mt-3 text-sm font-semibold sm:mt-4">Titles that fit</h3>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {facts.titles.map((title) => (
                    <li key={title} className="rounded-full bg-glacier px-3 py-1 text-sm font-medium">
                      {title}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      ) : (
        <p className="mt-3 text-[15px] leading-relaxed">
          No CV saved. Add one here and the search form fills it in for you.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-4 sm:mt-5">
        <button type="button" disabled={busy !== null} onClick={() => input.current?.click()} className={outlineButton}>
          {busy ?? (cv ? "Replace CV" : "Add CV")}
        </button>
        {canDelete && (
          <button type="button" disabled={busy !== null} onClick={openDelete} className={`${textButton} text-danger`}>
            {cv ? "Delete" : "Delete my CVs"}
          </button>
        )}
        <input
          ref={input}
          type="file"
          hidden
          aria-label="Choose your CV"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => take(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {children}
      <p className="mt-4 text-sm leading-relaxed text-steel-deep sm:mt-5">
        {cv && "Every search, letter and check uses this CV. "}It’s kept in a private store. Delete it any time.
      </p>
      {asking && (
        <ConfirmDelete
          saved={cv !== null}
          check={hasCheck}
          noPlace={newestHasNoPlace}
          onClose={() => setAsking(false)}
          onDeleted={() => router.refresh()}
        />
      )}
    </section>
  );
}

type ConfirmProps = { saved: boolean; check: boolean; noPlace: boolean; onClose: () => void; onDeleted: () => void };

function ConfirmDelete({ saved, check, noPlace, onClose, onDeleted }: ConfirmProps) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const remove = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/account/cv", { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      onDeleted();
      onClose();
    } catch {
      setState("failed");
    }
  };
  return (
    <Dialog labelledBy="delete-heading" onClose={() => state !== "busy" && onClose()} className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
      <div className="p-6 sm:p-7">
        <h2 id="delete-heading" className="text-xl font-semibold">
          {saved ? "Delete your saved CV?" : "Delete your CVs?"}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed">
          {saved ? "The file and what we read from it are removed" : "The files and what we read from them are removed"}
          {check && ", and so is your CV check"}. Past results stay. Your 7:00 email stops until you turn it back on.
        </p>
        {noPlace && (
          <p className="mt-3 text-[15px] leading-relaxed">
            Without a CV or a place, your 7:00 email can only find remote jobs open worldwide. Run a new search with a
            place to change that.
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={state === "busy"}
            onClick={remove}
            className={`inline-flex min-h-10 items-center rounded-full bg-danger px-5 text-[15px] font-semibold text-white disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
          >
            {state === "busy" ? "Deleting…" : "Delete CV"}
          </button>
          <button type="button" disabled={state === "busy"} onClick={onClose} className={`${outlineButton} min-h-10`}>
            Keep it
          </button>
        </div>
        {state === "failed" && (
          <p role="alert" className="mt-3 text-sm font-medium text-danger">
            Your CV could not be deleted. Try again.
          </p>
        )}
      </div>
    </Dialog>
  );
}
