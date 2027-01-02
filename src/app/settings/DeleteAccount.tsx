"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { focusRing } from "./styles";

export type Kept = { searches: number; matches: number; letters: number; savedCv: boolean; anyCv: boolean; check: boolean };

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

function removed({ searches, matches, letters, savedCv, anyCv, check }: Kept) {
  return [
    "Your account, and your sign-in on every device",
    searches > 0 && `${count(searches, "search", "searches")} and ${searches === 1 ? "its" : "their"} ${count(matches, "match", "matches")}`,
    letters > 0 && count(letters, "letter", "letters"),
    savedCv && "Your saved CV, the CVs on your searches, and what we read from them",
    !savedCv && anyCv && "The CVs on your searches, and what we read from them",
    check && "Your CV check",
  ].filter((line) => typeof line === "string");
}

export function DeleteAccount({ kept }: { kept: Kept }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(e) => {
          // Safari doesn't focus a clicked button, and the dialog gives focus back to what had it.
          e.currentTarget.focus();
          setAsking(true);
        }}
        className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-danger bg-white px-[18px] text-[15px] font-semibold text-danger hover:bg-danger/5 max-sm:w-full ${focusRing}`}
      >
        Delete my account
      </button>
      {asking && <Confirm kept={kept} onClose={() => setAsking(false)} />}
    </>
  );
}

function Confirm({ kept, onClose }: { kept: Kept; onClose: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const busy = state === "busy";

  const remove = async () => {
    if (busy) return;
    setState("busy");
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      // 401: it is already gone, or the session ended. The page load shows which.
      if (!res.ok && res.status !== 401) throw new Error(String(res.status));
      // A full load, so nothing of the account stays in the page.
      window.location.assign(res.ok ? "/?account=deleted" : "/sign-in");
    } catch {
      setState("failed");
    }
  };

  return (
    <Dialog
      labelledBy="delete-account-heading"
      describedBy="delete-account-about"
      onClose={() => !busy && onClose()}
      sheet
      className="w-[calc(100%-2rem)] max-w-[35rem] animate-[fade-in_150ms_ease-out] rounded-[20px] backdrop:animate-[fade-in_150ms_ease-out] motion-reduce:animate-none motion-reduce:backdrop:animate-none"
    >
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto px-5 pt-3 pb-8 sm:p-8">
        <div aria-hidden className="mx-auto mb-5 h-1 w-10 rounded-full bg-glacier-2 sm:hidden" />
        <h2 id="delete-account-heading" className="text-[1.375rem] font-semibold tracking-tight sm:text-[1.625rem]">
          Delete your account?
        </h2>
        <div id="delete-account-about" className="text-[15px] leading-relaxed sm:text-base">
          <p className="mt-4">This removes, for good:</p>
          <ul className="mt-3 flex list-disc flex-col gap-2.5 pl-[18px] marker:text-danger">
            {removed(kept).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-4">Your 7:00 email stops. You can sign in again later, but you start with nothing.</p>
        </div>
        {state === "failed" && (
          <p role="alert" className="mt-4 text-[15px] font-medium text-danger">
            Couldn’t delete your account. Try again.
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {/* First in the page, so the dialog opens with the focus on it. */}
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => !busy && onClose()}
            className={`inline-flex min-h-12 items-center justify-center rounded-full border border-navy bg-white px-6 text-[15px] font-semibold text-navy hover:bg-glacier aria-disabled:opacity-70 ${focusRing} focus:outline-2 focus:outline-offset-[3px] focus:outline-navy`}
          >
            Cancel
          </button>
          <button
            type="button"
            aria-disabled={busy}
            onClick={remove}
            className={`inline-flex min-h-12 items-center justify-center rounded-full bg-danger px-6 text-[15px] font-semibold text-white hover:bg-danger/90 aria-disabled:cursor-wait aria-disabled:opacity-70 ${focusRing}`}
          >
            {busy ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
