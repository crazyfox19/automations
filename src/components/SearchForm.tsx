"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { CheckIcon } from "@/components/CheckIcon";
import { GoogleButton } from "@/components/GoogleButton";
import { Meter } from "@/components/Meter";
import { useTimeLeft } from "@/components/useTimeLeft";
import { BOARDS } from "@/components/landing/shared";
import { CvLimitError, SignedOutError, checkCv, formatSize, uploadCv } from "@/lib/cv-upload";
import { JOB_TITLE_GROUPS, JOB_TITLES, joinSpellings, type JobTitle } from "@/lib/job-titles";
import type { Quota } from "@/lib/limits";
import { CV_ACCEPT, CV_INVALID, CV_LIMIT_REACHED, MAX_LOCATIONS, MAX_ROLES, PLACE_NEEDED, cvBadge, type CvMime } from "@/lib/validation";

type Stage = "idle" | "uploading" | "starting";
type PickedPlace = { id: string; label: string };
type PickedFile = { file: File; type: CvMime };
/** One upload of one picked file. `key` resolves to the R2 key once the file is stored. */
type UploadJob = { file: File; key: Promise<string> };
type UploadState = {
  status: "uploading" | "done" | "failed";
  progress: number;
};
type Suggestion = { id: string; label: string; name: string; detail: string };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const inputClass = `h-[3.375rem] w-full rounded-2xl bg-field px-4 text-base font-medium text-ink placeholder:text-steel-deep ${focusRing}`;
const labelClass = "mb-2 block text-[1.0625rem] font-semibold text-navy";
// A chip sits 5px inside its field, so its corners follow the field's.
const chipBase =
  "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-[11px] px-3.5 py-2 text-left text-[15px] leading-snug font-medium [overflow-wrap:anywhere] transition-[background-color,color,border-color,transform,opacity] duration-150 active:scale-[0.97]";
const chipPair = "inline-flex min-w-0 max-w-full";
const chipOn = "bg-navy text-white";
const chipOff = "bg-white text-ink hover:bg-glacier";

/** Where the search bar at the top of the page stops when it opens this field: the list below it is in view too. */
const fieldStop = "scroll-mt-[28svh]";

/** Characters kept at the end of a long file name, so "…FINAL_v3 (1).pdf" stays readable. */
const TAIL = 14;

function clean(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

function Check() {
  return <CheckIcon className="text-lemon" />;
}

/** A chosen item: a navy chip with a × button that removes it. */
function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className={chipPair}>
      <span className={`${chipBase} ${chipOn} rounded-r-none pr-3 active:scale-100`}>
        <Check />
        {label}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className={`inline-flex min-h-11 min-w-10 shrink-0 items-center justify-center rounded-r-[11px] bg-navy-2 text-white transition-colors hover:bg-ink ${focusRing}`}
      >
        <span aria-hidden>×</span>
      </button>
    </span>
  );
}

/** Splits text into lower-case words for the filter box; "#" and "+" stay so C# and C++ can be found. */
const filterWords = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9#+]+/)
    .filter(Boolean);

/** What was typed, in each way it may be spelled in the list: "front-end" as frontend, and half-typed "front-e" as fronte. */
const typedWords = (text: string) =>
  [joinSpellings(text.toLowerCase()), text.replace(/[-\u2010-\u2013]/g, ""), text].map(filterWords);

/** A title's words as they are, and with such spellings joined. */
const listWords = (text: string) => [...filterWords(text), ...filterWords(joinSpellings(text.toLowerCase()))];

/** Words of each job title's group, label and matching terms. A typed word must start one of them. */
const TITLE_WORDS = new Map(
  JOB_TITLE_GROUPS.flatMap((g) =>
    g.titles.map((t) => [t.label, listWords(`${g.name} ${t.label} ${t.terms.join(" ")}`)] as const),
  ),
);
/** Words of each job title's own name. A title that matches by name is listed before the others. */
const NAME_WORDS = new Map(JOB_TITLES.map((t) => [t.label, listWords(t.label)]));

/**
 * "Jobs you want": a box that opens a scrollable list of every job title, grouped, with a tick
 * beside each chosen one. Typing narrows the list. Only titles from the list can be chosen.
 */
function JobTitlePicker({
  chosen,
  full,
  labelId,
  hintId,
  onToggle,
}: {
  chosen: string[];
  full: boolean;
  labelId: string;
  hintId: string;
  onToggle: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(0);
  // What the last pick did, for screen readers. `turn` makes the same words be read again.
  const [said, setSaid] = useState({ text: "", turn: 0 });
  const ids = { input: useId(), list: useId() };
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const typed = typedWords(filter);
    const matches = (words: string[]) => typed.some((way) => way.every((w) => words.some((word) => word.startsWith(w))));
    const byName = (t: JobTitle) => matches(NAME_WORDS.get(t.label)!);
    const byAny = (t: JobTitle) => matches(TITLE_WORDS.get(t.label)!);
    const grouped = (fits: (t: JobTitle) => boolean) =>
      JOB_TITLE_GROUPS.map((g) => ({ name: g.name, titles: g.titles.filter(fits) })).filter((g) => g.titles.length > 0);

    const named = grouped(byName);
    if (named.length === 0) return grouped(byAny);
    const similar = JOB_TITLES.filter((t) => byAny(t) && !byName(t));
    return similar.length > 0 ? [...named, { name: "Similar titles", titles: similar }] : named;
  }, [filter]);
  const options = groups.flatMap((g) => g.titles.map((t) => t.label));
  const optionId = (i: number) => `${ids.list}-${i}`;
  const showActive = open && options.length > 0;

  // A tap or click anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // A new filter shows its first matches from the top of the list.
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [filter]);

  // Keeps the highlighted title in view while the arrow keys move through the list.
  useEffect(() => {
    if (showActive) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
    // optionId only depends on ids.list, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, showActive]);

  function change(label: string) {
    const text = chosen.includes(label) ? `${label} removed` : `${label} added, ${chosen.length + 1} of ${MAX_ROLES}`;
    setSaid((last) => ({ text, turn: last.turn + 1 }));
    onToggle(label);
  }

  /** Adds a title, or removes a chosen one, then closes the list, so it doesn't cover the chosen ones. */
  function pick(i: number, addOnly = false) {
    const label = options[i];
    if (!label) return;
    const on = chosen.includes(label);
    if (!on && full) return;
    if (on && addOnly) setSaid((last) => ({ text: `${label} is already chosen`, turn: last.turn + 1 }));
    else change(label);
    setFilter("");
    setActive(0);
    setOpen(false);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (options.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === "Enter") {
      // Enter adds a title. It never removes one, and never sends the form from this box.
      e.preventDefault();
      if (open) pick(active, true);
      else setOpen(true);
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else setFilter("");
    }
  }

  let index = 0;
  return (
    <div
      ref={box}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      className="rounded-2xl bg-field"
    >
      {/* The list opens right under the box, over the chosen titles. */}
      <div className="relative">
        <input
          id={ids.input}
          data-search-field="jobs"
          role="combobox"
          aria-labelledby={labelId}
          aria-describedby={hintId}
          aria-expanded={open}
          aria-controls={ids.list}
          aria-autocomplete="list"
          aria-activedescendant={showActive ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          value={filter}
          maxLength={60}
          placeholder={`Search or scroll ${JOB_TITLES.length} job titles`}
          onChange={(e) => {
            setFilter(e.target.value);
            setActive(0);
            setOpen(true);
            setSaid((last) => ({ ...last, text: "" }));
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
          className={`${inputClass} ${fieldStop} pr-12 text-ellipsis`}
        />
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className={`pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-navy transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
        {open && (
          <div
            ref={panel}
            className="absolute top-full right-0 left-0 z-20 mt-2 max-h-[min(24rem,55vh)] overflow-y-auto overscroll-contain rounded-xl border border-steel bg-white pb-1.5 shadow-soft"
          >
            {options.length > 0 ? (
              <div id={ids.list} role="listbox" aria-multiselectable="true" aria-labelledby={labelId}>
                {groups.map((g) => (
                  <div key={g.name} role="group" aria-label={g.name}>
                    <div
                      aria-hidden
                      className="sticky top-0 bg-white px-4 pt-3 pb-1.5 text-sm font-semibold text-steel-deep"
                    >
                      {g.name}
                    </div>
                    {g.titles.map((t) => {
                      const i = index++;
                      const on = chosen.includes(t.label);
                      const blocked = !on && full;
                      return (
                        <div
                          key={t.label}
                          id={optionId(i)}
                          role="option"
                          aria-selected={on}
                          aria-disabled={blocked || undefined}
                          // Keeps focus in the text box, ready to type the next title.
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setActive(i)}
                          onClick={() => pick(i)}
                          // The margin keeps a highlighted title clear of the sticky group name when scrolled to.
                          className={`flex scroll-mt-10 items-center gap-3 px-4 py-2.5 text-[15px] text-ink ${i === active ? "bg-glacier" : ""} ${blocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                        >
                          <span
                            aria-hidden
                            className={`flex size-5 shrink-0 items-center justify-center rounded-[5px] ${on ? "bg-navy" : "border border-steel bg-white"}`}
                          >
                            {on && <CheckIcon className="text-lemon" />}
                          </span>
                          <span className={`[overflow-wrap:anywhere] ${on ? "font-semibold" : ""}`}>{t.label}</span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <p id={ids.list} className="px-4 pt-3 text-[15px] text-ink [overflow-wrap:anywhere]">
                No job title matches “{clean(filter)}”. Try one word, like “data” or “design”.
              </p>
            )}
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {open && filter ? (
          options.length > 0 ? `${options.length} job titles found` : "No job title found"
        ) : (
          <span key={said.turn}>{said.text}</span>
        )}
      </span>
      {chosen.length > 0 && (
        // The space on top keeps the chosen titles off the box's focus outline.
        <div className="flex flex-wrap gap-1.5 px-[5px] pt-2 pb-[5px]">
          {chosen.map((label) => (
            <RemovableChip key={label} label={label} onRemove={() => change(label)} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * "+ Add a country or city": a text box that suggests places as you type (from /api/places).
 * Only suggested places can be added, so each one reaches n8n with its country code.
 */
function PlaceField({ disabled, onPick }: { disabled?: boolean; onPick: (place: PickedPlace) => boolean }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<{
    query: string;
    places: Suggestion[];
    failed?: boolean;
  } | null>(null);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const ids = { input: useId(), list: useId() };

  const query = clean(draft);
  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
        const res = await fetch(`/api/places?q=${encodeURIComponent(query)}&tz=${encodeURIComponent(tz)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data: { places: Suggestion[] } = await res.json();
        setResult({ query, places: data.places });
        setActive(0);
      } catch {
        if (!controller.signal.aborted) setResult({ query, places: [], failed: true });
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // The last answer stays up while the next one loads, so the list doesn't flicker.
  const list = query.length >= 2 ? result : null;
  const options = list?.places ?? [];
  const showList = focused && list !== null;
  const optionId = (i: number) => `${ids.list}-${i}`;

  function close() {
    setDraft("");
    setResult(null);
    setOpen(false);
  }

  function pick(i: number) {
    const place = options[i];
    if (place && onPick({ id: place.id, label: place.label })) close();
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (options.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape") {
      close();
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        data-search-field="where"
        disabled={disabled}
        onClick={() => {
          setOpen(true);
          // Lets the server load its place list while the first letters are typed.
          void fetch("/api/places?q=").catch(() => {});
        }}
        className={`${chipBase} ${chipOff} ${fieldStop} disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        + Add a country or city
      </button>
    );
  }
  return (
    <span className="relative flex w-full gap-1.5">
      <label htmlFor={ids.input} className="sr-only">
        Add a country or city
      </label>
      <input
        id={ids.input}
        data-search-field="where"
        autoFocus
        role="combobox"
        aria-expanded={showList && options.length > 0}
        aria-controls={ids.list}
        aria-autocomplete="list"
        aria-activedescendant={showList && options.length > 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={draft}
        maxLength={80}
        placeholder="City, state or country"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`h-11 min-w-0 flex-1 rounded-[11px] bg-white px-3.5 text-[15px] text-ink placeholder:text-steel-deep ${fieldStop} ${focusRing}`}
      />
      <button
        type="button"
        disabled={options.length === 0}
        onClick={() => pick(active)}
        className={`${chipBase} shrink-0 bg-lemon text-navy hover:bg-lemon-dark disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        Add
      </button>
      {showList && (
        <div className="absolute top-full left-0 z-20 mt-2 w-full overflow-hidden rounded-xl border border-steel bg-white py-1.5 shadow-soft">
          {options.length > 0 ? (
            <ul id={ids.list} role="listbox" aria-label="Places">
              {options.map((place, i) => (
                <li
                  key={place.id}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  // Keeps focus in the text box, so the list stays open until the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(i)}
                  className={`flex cursor-pointer flex-col px-4 py-2.5 ${i === active ? "bg-glacier" : ""}`}
                >
                  <span className="text-[15px] font-medium text-ink [overflow-wrap:anywhere]">{place.name}</span>
                  <span className="text-sm text-steel-deep [overflow-wrap:anywhere]">{place.detail}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-2.5 text-[15px] text-ink">
              {list?.failed
                ? "Couldn’t load places. Check your connection and try again."
                : "No place found. Try a city, state or country."}
            </p>
          )}
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {list === null ? "" : options.length > 0 ? `${options.length} places found` : "No place found"}
      </span>
    </span>
  );
}

/** Why the picked file can't be used, and what to do. Another file is no help once the day's CVs are used. */
const refusedFile = (why: string) => `${why} ${why === CV_LIMIT_REACHED ? "Press" : "Pick another file, or press"}`;

/** "3 of 5 searches left today" above the button. */
function SearchesLeft({ quota }: { quota: Quota }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-field px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-[18px]">
      <div>
        <p className="text-[15px] font-semibold text-ink">
          {quota.left} of {quota.limit} searches left today
        </p>
        <p className="text-sm text-steel-deep">Back to {quota.limit} at midnight, Lagos time</p>
      </div>
      <Meter left={quota.left} limit={quota.limit} wide />
    </div>
  );
}

function LimitReached({ quota, latest, onReset }: { quota: Quota; latest: Latest; onReset: () => void }) {
  const timeLeft = useTimeLeft(quota, onReset);
  return (
    <div role="status" className="flex flex-col gap-2.5 rounded-2xl bg-glacier-2 px-4 py-3.5 sm:flex-row-reverse sm:items-start sm:justify-between sm:gap-8 sm:px-[18px]">
      <Meter left={0} limit={quota.limit} wide />
      <div className="text-[15px] leading-relaxed text-ink">
        <p className="font-semibold">That’s your {quota.limit} searches for today.</p>
        <p>
          You can search again after midnight, Lagos time, in {timeLeft}.
          {latest?.dailyEmails !== false && " Your 7:00 email still comes tomorrow."}
        </p>
        {latest && (
          <Link href={`/results/${latest.id}`} className={`mt-1 inline-block rounded font-semibold text-navy underline-offset-4 hover:underline ${focusRing}`}>
            Open your latest results
          </Link>
        )}
      </div>
    </div>
  );
}

/** What "Search again" fills in. */
export type Prefill = { id: string; roles: string[]; places: PickedPlace[]; remoteOnly: boolean };

type Latest = { id: string; dailyEmails: boolean } | null;
type Props = {
  /** Null locks the form behind "Sign in to search". */
  account: { name: string; email: string } | null;
  /** Searches left today; null for the owner, who has no limit. */
  quota?: Quota | null;
  /** The person's newest search. */
  latest?: Latest;
  /** The CV saved on the account, used unless another file is picked. */
  saved?: { name: string; savedOn: string } | null;
  prefill?: Prefill | null;
  /** The session isn't known yet: the form is locked, without asking anyone to sign in. */
  loading?: boolean;
};

export function SearchForm({ account, quota = null, latest = null, saved = null, prefill = null, loading = false }: Props) {
  const router = useRouter();
  const ids = {
    name: useId(),
    email: useId(),
    emailHint: useId(),
    cv: useId(),
    cvHint: useId(),
    error: useId(),
    saveHint: useId(),
    remote: useId(),
    remoteHint: useId(),
    titles: useId(),
  };
  const fileInput = useRef<HTMLInputElement>(null);
  // The upload of the file now in the form. It starts as soon as the file is picked.
  const uploadJob = useRef<UploadJob | null>(null);

  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [roles, setRoles] = useState<string[]>(prefill?.roles ?? []);
  const [places, setPlaces] = useState<PickedPlace[]>(prefill?.places ?? []);
  const [remoteOnly, setRemoteOnly] = useState(prefill?.remoteOnly ?? false);
  const [saveCv, setSaveCv] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);

  // Set when the server says there are none left (another tab may have used them); newer page data replaces it.
  const [refused, setRefused] = useState<{ instead: Quota | null; quota: Quota } | null>(null);
  const shownQuota = refused && refused.instead === quota ? refused.quota : quota;
  const limitReached = shownQuota?.left === 0;
  const refresh = useCallback(() => router.refresh(), [router]);

  // Next keeps this page, hidden, while the results page is open. Coming back finds the form ready, not still
  // "Starting search…", and asks the server again how many searches are left.
  const wasHidden = useRef(false);
  const sent = useRef(false);
  useEffect(() => {
    if (wasHidden.current) refresh();
    wasHidden.current = false;
    return () => {
      wasHidden.current = true;
      setStage("idle");
      // A file picked for the last search isn't reused for the next one; a saved CV is offered from the account.
      if (!sent.current) return;
      sent.current = false;
      uploadJob.current = null;
      setUpload(null);
      setSaveCv(false);
      setFile(null);
    };
  }, [refresh]);

  const busy = stage !== "idle";
  const roleLimit = roles.length >= MAX_ROLES;
  const placeLimit = places.length >= MAX_LOCATIONS;

  function clearFile(message: string | null) {
    uploadJob.current = null;
    setUpload(null);
    setSaveCv(false);
    setFile(null);
    setFileError(message);
    if (fileInput.current) fileInput.current.value = "";
  }

  /**
   * Uploads the CV straight to storage, then asks n8n to read it, so the CV is understood
   * before the search starts. Progress only updates the page while this file is still the one picked.
   */
  function startUpload(picked: PickedFile): UploadJob {
    const job = { file: picked.file } as UploadJob;
    const current = () => uploadJob.current === job;
    uploadJob.current = job;
    setUpload({ status: "uploading", progress: 0 });

    job.key = uploadCv(picked.file, picked.type, (pct) => {
      if (current()) setUpload({ status: "uploading", progress: pct });
    }).catch((err) => {
      // The session ended: the new page data shows "Sign in to search".
      if (err instanceof SignedOutError) refresh();
      throw err;
    });

    job.key.then(
      async (cvKey) => {
        if (!current()) return;
        setUpload({ status: "done", progress: 100 });
        try {
          const res = await fetch("/api/cv-read", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cvKey }),
          });
          // 400: the stored file failed the server's check and was removed. 429: no more CVs today.
          if ((res.status === 400 || res.status === 429) && current()) {
            const data = await res.json().catch(() => ({}));
            clearFile(data.error ?? CV_INVALID);
          }
        } catch {
          // The search reads the CV itself if this call never arrives.
        }
      },
      (err) => {
        if (!current()) return;
        if (err instanceof CvLimitError) clearFile(err.message);
        else setUpload({ status: "failed", progress: 0 });
      },
    );
    return job;
  }

  async function takeFile(selected: File | undefined) {
    clearFile(null);
    if (!selected) return;
    const result = await checkCv(selected);
    if ("error" in result) return clearFile(result.error);
    const picked = { file: selected, type: result.type };
    setFile(picked);
    startUpload(picked);
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    void takeFile(e.dataTransfer.files?.[0]);
  }

  function toggleRole(label: string) {
    setRoles((list) =>
      list.includes(label) ? list.filter((r) => r !== label) : list.length >= MAX_ROLES ? list : [...list, label],
    );
  }

  function addPlace(place: PickedPlace) {
    if (places.some((p) => p.id === place.id || p.label.toLowerCase() === place.label.toLowerCase())) return true;
    if (placeLimit) return false;
    setPlaces((list) => [...list, place]);
    return true;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();

    if (fileError && saved) {
      // The file they picked was refused: don't search with the saved one unless they mean to.
      setFileError(null);
      return setError(`${refusedFile(fileError)} Search jobs again to use ${saved.name}.`);
    }
    if (fileError) {
      // The same without a saved CV: a search with no CV only when they mean it.
      setFileError(null);
      return setError(`${refusedFile(fileError)} Search jobs again to search without a CV.`);
    }
    if (roles.length === 0) return setError("Choose at least one job title from the list.");
    if (!file && !saved && places.length === 0) return setError(PLACE_NEEDED);

    try {
      let cvKey: string | undefined;
      if (file) {
        setStage("uploading");
        // Usually the upload finished while the form was being filled in. If it failed, try once more now.
        let job = uploadJob.current?.file === file.file ? uploadJob.current : startUpload(file);
        try {
          cvKey = await job.key;
        } catch {
          job = startUpload(file);
          cvKey = await job.key;
        }
      }

      setStage("starting");
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          // Without a key the server uses the saved CV.
          useSavedCv: !file && saved !== null,
          ...(file && { cvKey, cvName: file.file.name, saveCv }),
          roles,
          places: places.map((p) => p.id),
          remoteOnly,
        }),
      });
      const data = await res.json();
      if (res.status === 429 && !data.badCv) {
        setRefused({ instead: quota, quota: data });
        setStage("idle");
        return;
      }
      if (res.status === 401) refresh();
      // The CV is gone or unusable: that upload can't be sent again, and the saved one may have changed.
      if (data.badCv) {
        refresh();
        if (file) {
          // Shown under the field, so the next press asks before searching without it.
          clearFile(data.error);
          setStage("idle");
          return;
        }
      }
      if (!res.ok) throw new Error(data.error ?? "The search could not start.");
      sent.current = true;
      router.push(`/results/${data.searchId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStage("idle");
    }
  }

  const cvTitle = file?.file.name ?? saved?.name;
  const fileExt = cvBadge(cvTitle ?? "");

  return (
    <div className="flex flex-col gap-5 rounded-[2.125rem] bg-white p-[clamp(1.25rem,3vw,2.375rem)] text-base leading-normal shadow-[0_30px_60px_-34px_rgb(11_31_58/0.3)]">
      {!account && !loading && (
        <div className="rounded-2xl bg-navy p-[18px] text-white sm:p-6">
          <h3 className="text-[1.375rem] font-semibold tracking-tight sm:text-2xl">Sign in to search</h3>
          <p className="mt-3 max-w-[36rem] text-[15px] leading-relaxed text-glacier">
            Searching needs an account, so your matches reach you and no one else. It’s free: 5 searches a day.
          </p>
          <div className="mt-4">
            <GoogleButton className="h-[3.375rem] w-full rounded-2xl! px-6 text-base sm:w-auto" />
          </div>
          <Link
            href="/sign-in?use=email"
            className="mt-2 inline-flex min-h-11 items-center rounded font-semibold underline underline-offset-4 hover:text-lemon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lemon"
          >
            Use email instead
          </Link>
        </div>
      )}
      <form
        onSubmit={onSubmit}
        aria-describedby={error ? ids.error : undefined}
        inert={!account}
        className={`flex flex-col gap-5 ${account ? "" : "opacity-40"}`}
      >
        <div className="grid grid-cols-1 gap-5 wide:grid-cols-2">
          <div>
            <label htmlFor={ids.name} className={labelClass}>
              Name
            </label>
            <input
              id={ids.name}
              name="name"
              required
              maxLength={120}
              autoComplete="name"
              placeholder="Your full name"
              defaultValue={account?.name}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={ids.email} className={labelClass}>
              Email
            </label>
            <div className="flex h-[3.375rem] items-center gap-3 rounded-2xl bg-field px-4">
              <input
                id={ids.email}
                type="email"
                readOnly
                value={account?.email ?? ""}
                placeholder="Your email"
                aria-describedby={ids.emailHint}
                className={`min-w-0 flex-1 truncate rounded bg-transparent text-base font-medium text-ink placeholder:text-steel-deep ${focusRing}`}
              />
              {/* Only where a whole address fits beside it. The line below says the same. */}
              <span className="hidden shrink-0 text-sm text-steel-deep sm:inline wide:hidden">From your account</span>
            </div>
            <p id={ids.emailHint} className="mt-2 text-sm text-steel-deep">
              Your matches go here. It’s the email on your account.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 wide:grid-cols-2">
          <div>
            <p id={ids.titles} className={labelClass}>
              Jobs you want
            </p>
            <JobTitlePicker chosen={roles} full={roleLimit} labelId={ids.titles} hintId={`${ids.titles}-hint`} onToggle={toggleRole} />
            <p id={`${ids.titles}-hint`} className="mt-2.5 text-sm text-steel-deep">
              {roleLimit
                ? `That’s the most: ${MAX_ROLES} job titles. Remove one to choose another.`
                : roles.length > 0
                  ? `${roles.length} of ${MAX_ROLES} chosen.${file || saved ? " Up to 3 more titles that fit your CV are searched too." : ""}`
                  : "Choose up to 8: software, data, AI training, design, support, marketing, writing and more."}
            </p>
          </div>
          <fieldset>
            <legend className={labelClass}>Where</legend>
            <div className="flex flex-wrap gap-1.5 rounded-2xl bg-field p-[5px]">
              <button
                type="button"
                aria-pressed={places.length === 0}
                onClick={() => setPlaces([])}
                className={`${chipBase} ${places.length === 0 ? chipOn : chipOff} ${focusRing}`}
              >
                {places.length === 0 && <Check />}
                Anywhere in the world
              </button>
              {places.map((place) => (
                <RemovableChip
                  key={place.id}
                  label={place.label}
                  onRemove={() => setPlaces((list) => list.filter((p) => p.id !== place.id))}
                />
              ))}
              <PlaceField disabled={placeLimit} onPick={addPlace} />
            </div>
            <p className="mt-2.5 text-sm text-steel-deep" aria-live="polite">
              {placeLimit
                ? `That's the most: ${MAX_LOCATIONS} places. Remove one to add another.`
                : "Type a place and pick it from the list. Add a country to narrow it, like “Delaware US”."}
            </p>
          </fieldset>
        </div>

        <div>
          <div className="relative">
            <label
              htmlFor={ids.cv}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex cursor-pointer flex-col gap-x-4 gap-y-2.5 rounded-2xl py-3.5 pr-4 pl-5 sm:flex-row sm:items-center ${file ? "sm:pr-28" : ""} transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy ${dragging ? "bg-glacier-2" : "bg-field hover:bg-glacier"}`}
            >
              <span className="flex min-w-0 flex-1 items-center gap-4">
                {cvTitle && (
                  <span
                    aria-hidden
                    className={`flex h-[3.25rem] w-11 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold text-navy ${file ? "bg-lemon" : "bg-glacier-2"}`}
                  >
                    {fileExt}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[1.0625rem] leading-snug font-semibold text-navy">Your CV</span>
                  {cvTitle && (
                    <span className="flex min-w-0 font-medium text-ink" title={cvTitle}>
                      <span className="truncate">{cvTitle.slice(0, -TAIL)}</span>
                      <span className="max-w-full shrink-0 overflow-hidden text-ellipsis whitespace-pre">
                        {cvTitle.slice(-TAIL)}
                      </span>
                    </span>
                  )}
                  <span className={cvTitle ? "text-sm text-steel-deep" : "text-ink"} aria-live="polite">
                    {!file
                      ? saved
                        ? `Saved to your account on ${saved.savedOn}`
                        : "Optional. PDF, Word (DOCX), JPG or PNG, up to 5 MB."
                      : upload?.status === "uploading"
                        ? `${formatSize(file.file.size)} · uploading ${upload.progress}%`
                        : upload?.status === "failed"
                          ? `${formatSize(file.file.size)} · upload failed, we’ll try again when you search`
                          : `Uploaded just now · ${fileExt}, ${formatSize(file.file.size)}`}
                  </span>
                </span>
              </span>
              {!file && (
                <span className="inline-flex min-h-11 shrink-0 items-center self-start rounded-[11px] bg-white px-[18px] text-[15px] font-semibold text-navy sm:self-center">
                  {saved ? "Use another file" : "Choose a file"}
                </span>
              )}
              <input
                ref={fileInput}
                id={ids.cv}
                type="file"
                accept={CV_ACCEPT}
                className="sr-only"
                onChange={(e) => takeFile(e.target.files?.[0])}
                aria-invalid={fileError ? true : undefined}
                aria-describedby={!file && !saved ? ids.cvHint : undefined}
              />
            </label>
            {file && (
              <button
                type="button"
                onClick={() => clearFile(null)}
                className={`mt-2 rounded text-[15px] font-medium text-ink underline-offset-4 hover:underline sm:absolute sm:top-1/2 sm:right-4 sm:mt-0 sm:-translate-y-1/2 ${focusRing}`}
              >
                Remove
              </button>
            )}
          </div>
          {!file && !saved && (
            <p id={ids.cvHint} className="mt-2 text-sm text-steel-deep">
              Without a CV, we match on your job titles and places only.
            </p>
          )}
          {file && (
            <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-2xl bg-field p-4 sm:py-3.5">
              <input
                type="checkbox"
                checked={saveCv}
                onChange={(e) => setSaveCv(e.target.checked)}
                aria-describedby={ids.saveHint}
                className={`peer size-[22px] shrink-0 cursor-pointer appearance-none rounded-md border-[1.5px] border-steel-deep bg-white checked:border-navy checked:bg-navy ${focusRing}`}
              />
              <CheckIcon className="pointer-events-none absolute mt-[3px] ml-[3px] hidden text-lemon peer-checked:block" />
              <span>
                <span className="block text-[15px] font-semibold text-ink">Save this CV to my account</span>
                <span id={ids.saveHint} className="block text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">
                  {saved ? `It replaces ${saved.name}.` : "Next time it’s filled in for you."} Leave it off to use it for this
                  search only.
                </span>
              </span>
            </label>
          )}
          {fileError && (
            <p role="alert" className="mt-2 text-sm font-medium text-danger">
              {fileError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <p id={ids.remote} className="text-[1.0625rem] font-semibold text-navy">
              Remote only
            </p>
            <p id={ids.remoteHint} className="text-sm text-steel-deep">
              {remoteOnly ? "On: only roles you can do from home" : "Off: on-site, hybrid and remote roles all count"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={remoteOnly}
            aria-labelledby={ids.remote}
            aria-describedby={ids.remoteHint}
            onClick={() => setRemoteOnly((v) => !v)}
            className={`relative inline-flex h-[1.875rem] w-[3.25rem] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 ${remoteOnly ? "bg-navy" : "bg-glacier-3"} ${focusRing}`}
          >
            <span
              aria-hidden
              className={`inline-block size-6 rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none ${remoteOnly ? "translate-x-[22px] bg-lemon" : "translate-x-0 bg-white"}`}
            />
          </button>
        </div>

        {error && (
          <p
            id={ids.error}
            role="alert"
            className="rounded-xl border border-danger bg-white px-4 py-3 font-medium text-danger"
          >
            {error}
          </p>
        )}

        {shownQuota &&
          (limitReached ? (
            <LimitReached quota={shownQuota} latest={latest} onReset={refresh} />
          ) : (
            <SearchesLeft quota={shownQuota} />
          ))}

        <div className="flex flex-col items-center gap-3">
          <button
            type="submit"
            disabled={busy || limitReached}
            className={`inline-flex min-h-[3.75rem] w-full items-center justify-center rounded-2xl px-8 text-lg font-semibold text-navy transition-[transform,background-color] duration-300 ease-out-soft motion-reduce:transition-none ${limitReached ? "cursor-not-allowed bg-glacier-2" : "bg-lemon enabled:hover:-translate-y-[3px] enabled:hover:bg-lemon-light enabled:active:translate-y-0 enabled:active:scale-[0.985] motion-reduce:enabled:hover:translate-y-0 disabled:cursor-wait disabled:bg-lemon-dark"} ${focusRing}`}
          >
            {limitReached ? "Search again after midnight" : stage === "uploading"
              ? `Uploading CV… ${upload?.progress ?? 0}%`
              : stage === "starting"
                ? "Starting search…"
                : "Search jobs"}
          </button>
          <p className="text-center text-sm text-steel-deep">
            {limitReached
              ? `0 of ${shownQuota.limit} searches left today.`
              : `Searches ${BOARDS.length} job boards worldwide. Results in about 10 seconds.`}
          </p>
        </div>
        <p className="sr-only" aria-live="polite">
          {stage === "uploading" ? "Uploading CV" : stage === "starting" ? "Starting search" : ""}
        </p>
      </form>
    </div>
  );
}
