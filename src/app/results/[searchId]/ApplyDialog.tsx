"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/components/Dialog";
import { GoogleButton } from "@/components/GoogleButton";
import { Meter } from "@/components/Meter";
import { useTimeLeft } from "@/components/useTimeLeft";
import { gmailComposeUrl, mailtoUrl } from "@/lib/apply-email";
import type { CvState } from "@/lib/letters";
import type { Quota } from "@/lib/limits";
import { sourceName } from "@/lib/sources";
import { OR_WORD, type LetterKind } from "@/lib/validation";

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  score: number | null;
  reason: string | null;
  url: string;
  source: string | null;
  status: string;
  /** Found for a title n8n added from the CV, not one the person chose; listed after the person's own titles. */
  fromCv: boolean;
  /** Where the job takes applications by email, if it does. */
  applyEmail: string | null;
  postedAt: string | null;
  /** An application was written for it. Only the search's owner is told. */
  written: boolean;
};

type Letter = { subject: string | null; body: string };
/** What the person changed, by job and kind. */
export type Edits = Map<string, Letter>;

/** GET /api/jobs/[jobId]. `mine` only for the search's owner. */
type Details = {
  about: string;
  signedIn: boolean;
  mine: {
    letters: Record<LetterKind, Letter | null>;
    writing: LetterKind | null;
    quota: Quota | null;
    cvName: string | null;
    cv: CvState;
    gmailAccount: string | null;
  } | null;
};

const POLL_MS = 2_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const outline = `inline-flex items-center justify-center rounded-full border border-navy bg-white font-medium text-navy hover:bg-glacier disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
const strongLink = `rounded font-semibold text-navy underline-offset-4 hover:underline ${focusRing}`;
const pad = "px-5 sm:px-8";

function posted(iso: string | null) {
  if (!iso) return null;
  const days = Math.floor((Date.now() - Date.parse(iso)) / DAY_MS);
  if (days < 1) return "Posted today";
  if (days === 1) return "Posted yesterday";
  return days <= 30 ? `Posted ${days} days ago` : "Posted over a month ago";
}

export function ApplyDialog({
  job,
  searchId,
  edits,
  onWritten,
  onClose,
}: {
  job: Job;
  searchId: string;
  edits: Edits;
  onWritten: () => void;
  onClose: () => void;
}) {
  const heading = useId();
  const [details, setDetails] = useState<Details | "failed" | null>(null);
  const [kind, setKind] = useState<LetterKind>(job.applyEmail ? "email" : "letter");
  const [busy, setBusy] = useState<LetterKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/jobs/${job.id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      return (await res.json()) as Details;
    } catch {
      return null;
    }
  }, [job.id]);

  useEffect(() => {
    let open = true;
    void load().then((data) => {
      if (!open) return;
      setDetails(data ?? "failed");
      // Opens on what was written: the usual kind for this job first, then the other.
      const letters = data?.mine?.letters;
      const usual = job.applyEmail ? "email" : "letter";
      const other = usual === "email" ? "letter" : "email";
      if (letters && !letters[usual] && letters[other]) setKind(other);
      if (data?.mine?.writing) setKind(data.mine.writing);
    });
    return () => {
      open = false;
    };
  }, [load, job.applyEmail]);

  const data = details === "failed" ? null : details;
  const mine = data?.mine ?? null;
  const reload = useCallback(() => void load().then((fresh) => fresh && setDetails(fresh)), [load]);

  // Being written from before the popup was closed: look until it's there.
  const writingElsewhere = busy === null && mine?.writing ? mine.writing : null;
  useEffect(() => {
    if (!writingElsewhere) return;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [writingElsewhere, reload]);

  const writing = busy ?? writingElsewhere;
  const letter = mine?.letters[kind] ?? null;
  const editKey = `${job.id} ${kind}`;

  const write = async (again: boolean) => {
    const wanted = kind;
    setBusy(wanted);
    setError(null);
    try {
      const res = await fetch("/api/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id, kind: wanted, again }),
      });
      const answer = (await res.json()) as { letter?: Letter; quota?: Quota | null; error?: string };
      if (answer.letter) {
        const written = answer.letter;
        edits.delete(`${job.id} ${wanted}`);
        setDetails((now) =>
          now && now !== "failed" && now.mine
            ? { ...now, mine: { ...now.mine, writing: null, quota: answer.quota ?? null, letters: { ...now.mine.letters, [wanted]: written } } }
            : now,
        );
        scroller.current?.scrollTo({ top: 0 });
        onWritten();
      } else {
        // Signed out, no CV, or none left: the fresh details show which.
        if (res.status !== 429) setError(answer.error ?? "Something went wrong. Try again.");
        const fresh = await load();
        if (fresh) setDetails(fresh);
      }
    } catch {
      setError("We couldn’t reach the site. Check your connection and try again.");
      // The letter may have been written all the same: look once the connection is back.
      for (let i = 0; i < 5; i++) {
        const fresh = await load();
        if (fresh) {
          setDetails(fresh);
          break;
        }
        await new Promise((done) => setTimeout(done, POLL_MS));
      }
    } finally {
      setBusy(null);
    }
  };

  const source = sourceName(job.source);
  const from = [source && `via ${source}`, posted(job.postedAt)].filter(Boolean).join(" · ");
  const adUrl = /^https?:\/\//i.test(job.url) ? job.url : null;
  const ad = adUrl && (
    <a href={adUrl} target="_blank" rel="noopener noreferrer" className={`text-[15px] ${strongLink}`}>
      Read the full ad{source && ` on ${source}`}
      <span className="sr-only"> (opens in new tab)</span>
    </a>
  );

  return (
    <Dialog
      labelledBy={heading}
      onClose={onClose}
      sheet
      className="w-[calc(100%-2rem)] max-w-[45rem] rounded-[20px] max-sm:max-h-[calc(100dvh-4rem)]"
    >
      <div ref={scroller} className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-glacier-3 sm:hidden" />
        <div className={`flex items-start gap-3 pt-3.5 sm:gap-4 sm:pt-7 ${pad}`}>
          <span
            aria-label={job.score === null ? "Not scored yet" : `Match score ${job.score} out of 100`}
            className={`flex h-9 w-12 shrink-0 items-center justify-center rounded-lg text-base font-semibold text-navy tabular-nums sm:h-10 sm:w-[3.25rem] sm:text-lg ${(job.score ?? 0) >= 85 ? "bg-lemon" : "bg-glacier"}`}
          >
            {job.score ?? "–"}
          </span>
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <h2 id={heading} className="text-[1.375rem] leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
              {job.title}
            </h2>
            <p className="mt-1 text-[15px] sm:text-base">{[job.company, job.location].filter(Boolean).join(" · ")}</p>
            {from && <p className="text-sm text-steel-deep">{from}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`-mr-1 flex size-9 shrink-0 items-center justify-center rounded-full bg-glacier text-navy hover:bg-glacier-2 sm:size-10 ${focusRing}`}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>

        {letter && mine && writing !== kind ? (
          <WrittenLetter
            key={`${kind} ${letter.body}`}
            kind={kind}
            letter={letter}
            edited={edits.get(editKey)}
            onEdit={(value) => edits.set(editKey, value)}
            job={job}
            mine={mine}
            ad={ad}
            error={error}
            busy={writing !== null}
            onSwitch={() => {
              setError(null);
              setKind(kind === "email" ? "letter" : "email");
            }}
            onAgain={() => write(true)}
            onReset={reload}
          />
        ) : (
          <>
            <div className={`flex flex-col gap-6 pt-5 pb-7 sm:gap-8 sm:pt-6 sm:pb-6 ${pad}`}>
              {job.reason && (
                <section className="rounded-xl bg-glacier px-3.5 py-3 sm:p-4">
                  <h3 className="text-sm font-semibold">Why it fits</h3>
                  <p className="mt-0.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]">{job.reason}</p>
                </section>
              )}
              {data?.about && (
                <section>
                  <h3 className="font-semibold">About the role</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]">{data.about}</p>
                  {ad && <p className="mt-1.5">{ad}</p>}
                </section>
              )}
              <section>
                <h3 className="font-semibold">How to apply</h3>
                <p className="mt-0.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
                  {job.applyEmail ? `By email to ${job.applyEmail}` : "On the company’s site"}
                </p>
                {details && !data?.about && ad && <p className="mt-1.5">{ad}</p>}
              </section>
            </div>
            <WritePanel
              job={job}
              searchId={searchId}
              details={details}
              kind={kind}
              writing={writing}
              error={error}
              onKind={(next) => {
                setError(null);
                setKind(next);
              }}
              onWrite={() => write(false)}
              onReset={reload}
              onRetry={() => void load().then((fresh) => setDetails(fresh ?? "failed"))}
            />
          </>
        )}
      </div>
    </Dialog>
  );
}

function LettersLeft({ quota, className = "" }: { quota: Quota; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 text-[15px] font-semibold ${className}`}>
      {quota.left} of {quota.limit} letters left today
      <Meter left={quota.left} limit={quota.limit} />
    </span>
  );
}

const KIND_NAMES: Record<LetterKind, string> = { email: "Email", letter: "Cover letter" };

function WritePanel({
  job,
  searchId,
  details,
  kind,
  writing,
  error,
  onKind,
  onWrite,
  onReset,
  onRetry,
}: {
  job: Job;
  searchId: string;
  details: Details | "failed" | null;
  kind: LetterKind;
  writing: LetterKind | null;
  error: string | null;
  onKind: (kind: LetterKind) => void;
  onWrite: () => void;
  onReset: () => void;
  onRetry: () => void;
}) {
  const group = useId();
  const panel = (children: ReactNode) => <section className={`bg-mist py-5 sm:pt-6 sm:pb-7 ${pad}`}>{children}</section>;
  const title = <h3 className="text-[17px] font-semibold sm:text-lg">Write my application</h3>;

  if (details === null) return panel(<>{title}<p role="status" className="mt-3 text-[15px] text-steel-deep">Loading…</p></>);
  if (details === "failed") {
    return panel(
      <>
        {title}
        <p role="alert" className="mt-3 text-[15px]">This didn’t load. Check your connection and try again.</p>
        <button type="button" onClick={onRetry} className={`mt-3 min-h-10 px-4 text-[15px] ${outline}`}>Try again</button>
      </>,
    );
  }

  const { mine, signedIn } = details;
  if (!mine) {
    return panel(
      <>
        <h3 className="text-[17px] font-semibold sm:text-lg">Sign in to write your application</h3>
        {signedIn && (
          <p className="mt-2 text-[15px] leading-relaxed text-steel-deep">
            This search belongs to another account. Sign in with the one it was made with.
          </p>
        )}
        <div className="mt-4">
          <GoogleButton onLight returnTo={`/results/${searchId}`} className="h-[3.25rem] w-full px-6 text-base sm:w-auto" />
          {!signedIn && (
            <Link href={`/sign-in?use=email&to=${searchId}`} className="mt-2 flex min-h-11 w-fit items-center rounded text-[15px] font-semibold text-navy underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
              Use email instead
            </Link>
          )}
        </div>
      </>,
    );
  }
  if (mine.cv === "none") {
    return panel(
      <>
        {title}
        <p className="mt-3 text-[15px] leading-relaxed">Writing an application needs your CV. Add it on your next search.</p>
      </>,
    );
  }
  if (mine.cv === "deleted" || mine.cv === "unreadable") {
    return panel(
      <>
        {title}
        <p className="mt-3 text-[15px] leading-relaxed">
          {mine.cv === "deleted"
            ? "The CV from this search was deleted, so there’s nothing to write from. Start a new search to write applications."
            : `We couldn’t read the CV from this search. Save it as a PDF from Word or Google Docs, so its text can be selected, then start a new search. ${OR_WORD}`}
        </p>
        <Link href={`/?from=${searchId}#search`} className={`mt-4 min-h-11 px-5 text-[15px] ${outline}`}>
          Start a new search
        </Link>
      </>,
    );
  }
  if (mine.quota?.left === 0 && writing === null) return panel(<>{title}<UsedUp job={job} quota={mine.quota} onReset={onReset} /></>);

  return (
    <>
      <section className={`bg-mist pt-5 sm:pt-6 ${pad}`}>
        {title}
        <fieldset disabled={writing !== null} className="mt-3 inline-flex rounded-full border border-steel bg-white p-[3px]">
          <legend className="sr-only">What to write</legend>
          {(["email", "letter"] as const).map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-full px-[18px] py-2 text-sm leading-[1.125rem] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy ${k === kind ? "bg-navy text-white" : "font-medium text-navy"}`}
            >
              <input type="radio" name={group} checked={k === kind} onChange={() => onKind(k)} className="sr-only" />
              {KIND_NAMES[k]}
            </label>
          ))}
        </fieldset>
        <p className="mt-3.5 text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">
          {mine.cvName
            ? `Written from your saved CV, ${mine.cvName}, for this job. You read it before anything is sent.`
            : "Written from this search’s CV, for this job. You read it before anything is sent."}
        </p>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
      </section>
      {/* Stays in reach at the bottom of the sheet on phones. */}
      <div
        className={`flex flex-col items-center gap-3 bg-mist pt-3.5 pb-5 max-sm:sticky max-sm:bottom-0 sm:flex-row sm:justify-between sm:pb-7 ${pad}`}
      >
        <button
          type="button"
          // Not `disabled`, which would drop the focus while it writes.
          aria-disabled={writing !== null}
          onClick={() => writing === null && onWrite()}
          className={`inline-flex min-h-[3.25rem] w-full items-center justify-center rounded-full bg-lemon px-7 font-semibold text-navy sm:min-h-12 sm:w-auto ${writing ? "cursor-wait" : "hover:bg-lemon-dark"} ${focusRing}`}
        >
          <span aria-live="polite">{writing ? "Writing your application…" : "Write my application"}</span>
        </button>
        {mine.quota && <LettersLeft quota={mine.quota} />}
      </div>
    </>
  );
}

function UsedUp({ job, quota, onReset }: { job: Job; quota: Quota; onReset: () => void }) {
  const timeLeft = useTimeLeft(quota, onReset);
  return (
    <>
      <div className="mt-3.5 flex justify-between gap-6 rounded-xl bg-glacier-2 px-4 py-3 sm:px-[18px]">
        <div>
          <p className="text-[15px] font-semibold">That’s your {quota.limit} letters for today.</p>
          <p className="mt-0.5 max-w-[30rem] text-[15px] leading-relaxed">
            You can write more after midnight, Lagos time, in {timeLeft}. Letters you wrote today stay on each job.
          </p>
        </div>
        <span className="mt-2 hidden sm:block"><Meter left={0} limit={quota.limit} /></span>
      </div>
      <div className="mt-3.5 flex flex-col items-center gap-3 sm:mt-4 sm:flex-row sm:gap-4">
        <button
          type="button"
          disabled
          className="inline-flex min-h-[3.25rem] w-full cursor-not-allowed items-center justify-center rounded-full bg-glacier-2 px-7 font-semibold text-navy sm:min-h-12 sm:w-auto"
        >
          Write more after midnight
        </button>
        <span className="inline-flex items-center gap-3 text-[15px] text-steel-deep">
          0 of {quota.limit} letters left today
          <span className="sm:hidden"><Meter left={0} limit={quota.limit} /></span>
        </span>
      </div>
      <p className="mt-3.5 text-[15px] [overflow-wrap:anywhere]">
        You can still apply yourself {job.applyEmail ? `at ${job.applyEmail}.` : "on the company’s site."}
      </p>
    </>
  );
}

function WrittenLetter({
  kind,
  letter,
  edited,
  onEdit,
  job,
  mine,
  ad,
  error,
  busy,
  onSwitch,
  onAgain,
  onReset,
}: {
  kind: LetterKind;
  letter: Letter;
  edited: Letter | undefined;
  onEdit: (letter: Letter) => void;
  job: Job;
  mine: NonNullable<Details["mine"]>;
  ad: ReactNode;
  error: string | null;
  busy: boolean;
  onSwitch: () => void;
  onAgain: () => void;
  onReset: () => void;
}) {
  const ids = { subject: useId(), body: useId() };
  const [text, setText] = useState<Letter>(edited ?? letter);
  const [copied, setCopied] = useState<"" | "done" | "failed">("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (part: Partial<Letter>) => {
    const next = { ...text, ...part };
    setText(next);
    onEdit(next);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.body);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 4_000);
  };

  const email = kind === "email";
  const draft = { to: job.applyEmail ?? "", subject: text.subject ?? "", body: text.body };
  const primary = `inline-flex min-h-[3.25rem] items-center justify-center rounded-full bg-navy px-[22px] text-[15px] font-semibold text-white hover:bg-navy-2 max-sm:w-full max-sm:text-base sm:min-h-[2.6875rem] ${focusRing}`;
  const second = `min-h-12 px-[22px] text-[15px] max-sm:w-full sm:min-h-[2.6875rem] ${outline}`;
  const plain = `inline-flex min-h-11 items-center justify-center rounded-full px-3 text-[15px] font-medium text-navy underline-offset-4 hover:underline max-sm:w-full ${focusRing}`;
  const used = mine.quota?.left === 0;

  return (
    <>
      <div className={`pt-4 pb-6 sm:pt-6 ${pad}`}>
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-[17px] font-semibold sm:text-lg">{email ? "Your application email" : "Your cover letter"}</h3>
          <button type="button" onClick={onSwitch} className={`shrink-0 text-sm ${strongLink}`}>
            {email ? "Cover letter instead" : "Email instead"}
          </button>
        </div>
        <p className="mt-0.5 text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">
          Written from {mine.cvName ?? "your CV"} for this job. Change anything before you send.
        </p>
        <div className="mt-3.5 rounded-xl border border-steel px-4 py-3.5 focus-within:border-navy focus-within:ring-1 focus-within:ring-navy sm:px-5">
          {email && (
            <>
              {job.applyEmail && <p className="text-sm text-steel-deep [overflow-wrap:anywhere]">To: {job.applyEmail}</p>}
              <div className="mt-1.5 flex items-baseline gap-1 border-b border-glacier-2 pb-2.5 text-sm">
                <label htmlFor={ids.subject}>Subject:</label>
                <input
                  id={ids.subject}
                  value={text.subject ?? ""}
                  maxLength={200}
                  onChange={(e) => change({ subject: e.target.value })}
                  className="min-w-0 flex-1 bg-transparent outline-none max-sm:text-base"
                />
              </div>
            </>
          )}
          <label htmlFor={ids.body} className="sr-only">{email ? "Message" : "Cover letter"}</label>
          <textarea
            id={ids.body}
            value={text.body}
            onChange={(e) => change({ body: e.target.value })}
            rows={10}
            className={`field-sizing-content block min-h-48 w-full resize-none bg-transparent leading-relaxed outline-none max-sm:text-base sm:text-[15px] ${email ? "mt-3" : ""}`}
          />
        </div>
        <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap">
          {email ? (
            <>
              <a href={gmailComposeUrl(draft, mine.gmailAccount)} target="_blank" rel="noopener noreferrer" className={primary}>
                Open in Gmail<span className="sr-only"> (opens in new tab)</span>
              </a>
              <a href={mailtoUrl(draft)} className={second}>Use another email app</a>
              <button type="button" onClick={copy} className={plain}>Copy message</button>
            </>
          ) : (
            <>
              <button type="button" onClick={copy} className={primary}>Copy letter</button>
              <button type="button" onClick={() => printLetter(`Cover letter ${job.company}`)} className={second}>
                Download as PDF
              </button>
            </>
          )}
          <span aria-live="polite" className="text-sm text-steel-deep">
            {copied === "done" ? "Copied" : copied === "failed" ? "Couldn’t copy. Select the text instead." : ""}
          </span>
        </div>
        {email && (
          <p className="mt-4 text-sm leading-relaxed text-steel-deep">
            Attach your CV in Gmail before you send. Links can’t attach files.
          </p>
        )}
        {ad && <p className="mt-3">{ad}</p>}
        {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
      </div>
      <div className={`flex flex-col items-start gap-2.5 bg-mist py-5 sm:flex-row sm:items-center sm:justify-between ${pad}`}>
        <span className="inline-flex items-center gap-3">
          <button type="button" disabled={busy || used || mine.cv !== "ready"} onClick={onAgain} className={`min-h-9 px-4 text-[15px] ${outline}`}>
            Write it again
          </button>
          {mine.quota && !used && <span className="text-sm text-steel-deep">Uses 1 letter</span>}
          {mine.quota && used && <AfterMidnight quota={mine.quota} onReset={onReset} />}
        </span>
        {mine.quota && <LettersLeft quota={mine.quota} />}
      </div>
      {!email && createPortal(<div className="print-letter">{text.body}</div>, document.body)}
    </>
  );
}

function AfterMidnight({ quota, onReset }: { quota: Quota; onReset: () => void }) {
  return <span className="text-sm text-steel-deep">After midnight, in {useTimeLeft(quota, onReset)}</span>;
}

/** The browser's print view, where "Save as PDF" is. Only the letter prints (see .print-letter in globals.css). */
function printLetter(name: string) {
  const title = document.title;
  // Browsers suggest the page title as the file name.
  document.title = name;
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}
