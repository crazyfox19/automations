"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { CheckIcon } from "@/components/CheckIcon";
import { BOARDS } from "@/components/landing/shared";
import { JOB_TITLE_GROUPS, JOB_TITLES } from "@/lib/job-titles";
import { MAX_CV_BYTES, MAX_LOCATIONS, MAX_ROLES, cvTypeFromName, sniffCvType, type CvMime } from "@/lib/validation";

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
const inputClass = `h-[3.25rem] w-full rounded-[10px] border border-steel bg-white px-4 text-base text-ink placeholder:text-steel-deep transition-[border-color,box-shadow] duration-150 hover:border-steel-deep focus:border-navy ${focusRing}`;
const labelClass = "mb-2 block text-sm font-semibold text-ink";
// The radius is half the one-line height, so one line is a pill and a long title wraps into a rounded box.
const chipBase =
  "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-[1.375rem] px-4 py-2 text-left text-[15px] leading-snug font-medium [overflow-wrap:anywhere] transition-[background-color,color,border-color,transform,opacity] duration-150 active:scale-[0.97]";
const chipPair = "inline-flex min-w-0 max-w-full";
const chipOn = "bg-navy text-white";
const chipOff = "border border-steel bg-white text-ink hover:border-navy";

/** Characters kept at the end of a long file name, so "…FINAL_v3 (1).pdf" stays readable. */
const TAIL = 14;

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function clean(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

/** Checks extension, size and the file's first bytes before anything is uploaded. */
async function checkCv(file: File): Promise<{ type: CvMime } | { error: string }> {
  const type = cvTypeFromName(file.name);
  if (!type) return { error: "Choose a PDF or DOCX file." };
  if (file.size === 0) return { error: "That file is empty." };
  if (file.size > MAX_CV_BYTES)
    return {
      error: `That file is ${formatSize(file.size)}. The limit is 5 MB.`,
    };
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (sniffCvType(head) !== type) return { error: "That file is not a valid PDF or DOCX." };
  return { type };
}

function uploadToR2(url: string, file: File, type: string, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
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
        className={`inline-flex min-h-11 min-w-10 shrink-0 items-center justify-center rounded-r-[1.375rem] bg-navy-2 text-white transition-colors hover:bg-ink ${focusRing}`}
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

/** Words of each job title's group, label and matching terms. A typed word must start one of them. */
const TITLE_WORDS = new Map(
  JOB_TITLE_GROUPS.flatMap((g) =>
    g.titles.map((t) => [t.label, filterWords(`${g.name} ${t.label} ${t.terms.join(" ")}`)] as const),
  ),
);

/**
 * "Jobs you want": a box that opens a scrollable list of every job title, grouped, with a tick
 * beside each chosen one. Typing narrows the list. Only titles from the list can be chosen.
 */
function JobTitlePicker({
  chosen,
  full,
  labelId,
  onToggle,
}: {
  chosen: string[];
  full: boolean;
  labelId: string;
  onToggle: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(0);
  const ids = { input: useId(), list: useId() };
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const typed = filterWords(filter);
    return JOB_TITLE_GROUPS.map((g) => ({
      name: g.name,
      titles: g.titles.filter((t) => {
        const words = TITLE_WORDS.get(t.label)!;
        return typed.every((w) => words.some((word) => word.startsWith(w)));
      }),
    })).filter((g) => g.titles.length > 0);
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

  function toggle(i: number) {
    const label = options[i];
    if (!label) return;
    if (!chosen.includes(label) && full) return;
    onToggle(label);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (options.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === "Enter") {
      // Enter chooses a title; it never sends the form from this box.
      e.preventDefault();
      if (open) toggle(active);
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
    >
      {/* The list opens right under the box, over the chosen titles. */}
      <div className="relative">
        <input
          id={ids.input}
          role="combobox"
          aria-labelledby={labelId}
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
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
          className={`${inputClass} pr-12`}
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
                          // Keeps focus in the text box, so the list stays open for the next choice.
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setActive(i)}
                          onClick={() => toggle(i)}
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
        {open && filter ? (options.length > 0 ? `${options.length} job titles found` : "No job title found") : ""}
      </span>
      {chosen.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {chosen.map((label) => (
            <RemovableChip key={label} label={label} onRemove={() => onToggle(label)} />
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
        disabled={disabled}
        onClick={() => {
          setOpen(true);
          // Lets the server load its place list while the first letters are typed.
          void fetch("/api/places?q=").catch(() => {});
        }}
        className={`${chipBase} ${chipOff} disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        + Add a country or city
      </button>
    );
  }
  return (
    <span className="relative flex w-full gap-2 sm:w-auto">
      <label htmlFor={ids.input} className="sr-only">
        Add a country or city
      </label>
      <input
        id={ids.input}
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
        className={`h-11 min-w-0 flex-1 rounded-full border border-navy bg-white px-4 text-[15px] text-ink placeholder:text-steel-deep sm:w-72 ${focusRing}`}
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
        <div className="absolute top-full left-0 z-20 mt-2 w-full overflow-hidden rounded-xl border border-steel bg-white py-1.5 shadow-soft sm:w-[26rem] sm:max-w-[calc(100vw-5rem)]">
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

export function SearchForm() {
  const router = useRouter();
  const ids = {
    name: useId(),
    email: useId(),
    cv: useId(),
    error: useId(),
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
  const [roles, setRoles] = useState<string[]>([]);
  const [places, setPlaces] = useState<PickedPlace[]>([]);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = stage !== "idle";
  const roleLimit = roles.length >= MAX_ROLES;
  const placeLimit = places.length >= MAX_LOCATIONS;

  function clearFile(message: string | null) {
    uploadJob.current = null;
    setUpload(null);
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

    job.key = (async () => {
      const signRes = await fetch("/api/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: picked.file.name,
          contentType: picked.type,
          size: picked.file.size,
        }),
      });
      const sign = await signRes.json().catch(() => ({}));
      if (!signRes.ok) throw new Error(sign.error ?? "Your CV could not be uploaded. Try again.");
      await uploadToR2(sign.uploadUrl, picked.file, picked.type, (pct) => {
        if (current()) setUpload({ status: "uploading", progress: pct });
      }).catch(() => {
        throw new Error("Your CV could not be uploaded. Check your connection and try again.");
      });
      return sign.key as string;
    })();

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
          // 400 means the stored file failed the server's check and was removed.
          if (res.status === 400 && current()) {
            const data = await res.json().catch(() => ({}));
            clearFile(data.error ?? "That file is not a valid PDF or DOCX of 5 MB or less.");
          }
        } catch {
          // The search reads the CV itself if this call never arrives.
        }
      },
      () => {
        if (current()) setUpload({ status: "failed", progress: 0 });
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
    const email = String(form.get("email") ?? "").trim();

    if (!file) return setError(fileError ?? "Add your CV (PDF or DOCX, up to 5 MB).");
    if (roles.length === 0) return setError("Choose at least one job title from the list.");

    try {
      setStage("uploading");
      // Usually the upload finished while the form was being filled in. If it failed, try once more now.
      let job = uploadJob.current?.file === file.file ? uploadJob.current : startUpload(file);
      let cvKey: string;
      try {
        cvKey = await job.key;
      } catch {
        job = startUpload(file);
        cvKey = await job.key;
      }

      setStage("starting");
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          cvKey,
          roles,
          places: places.map((p) => p.id),
          remoteOnly,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The search could not start.");
      router.push(`/results/${data.searchId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStage("idle");
    }
  }

  const fileExt = file ? (file.type === "application/pdf" ? "PDF" : "DOCX") : "CV";

  return (
    <form
      onSubmit={onSubmit}
      aria-describedby={error ? ids.error : undefined}
      className="flex flex-col gap-[22px] rounded-2xl border border-steel bg-white p-5 shadow-soft sm:gap-7 sm:p-10"
    >
      <div className="grid gap-[22px] sm:grid-cols-2 sm:gap-4">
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
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={ids.email} className={labelClass}>
            Email
          </label>
          <input
            id={ids.email}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor={ids.cv} className={labelClass}>
          CV
        </label>
        <label
          htmlFor={ids.cv}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer items-center gap-4 rounded-[10px] border p-4 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy ${dragging ? "border-navy bg-glacier" : "border-steel bg-mist hover:bg-glacier/60"}`}
        >
          <span
            aria-hidden
            className={`flex h-[3.25rem] w-11 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold text-navy ${file ? "bg-lemon" : "bg-glacier-2"}`}
          >
            {fileExt}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {file ? (
              <span className="flex min-w-0 font-medium text-ink" title={file.file.name}>
                <span className="truncate">{file.file.name.slice(0, -TAIL)}</span>
                <span className="max-w-full shrink-0 overflow-hidden text-ellipsis whitespace-pre">
                  {file.file.name.slice(-TAIL)}
                </span>
              </span>
            ) : (
              <span className="font-medium text-ink">Drop your CV here, or choose a file</span>
            )}
            <span className="text-sm text-steel-deep" aria-live="polite">
              {!file
                ? "PDF or DOCX, up to 5 MB"
                : upload?.status === "uploading"
                  ? `${formatSize(file.file.size)} · uploading ${upload.progress}%`
                  : upload?.status === "failed"
                    ? `${formatSize(file.file.size)} · upload failed, we’ll try again when you search`
                    : `${formatSize(file.file.size)} · uploaded`}
            </span>
          </span>
          <span className="hidden text-[15px] text-ink underline-offset-4 sm:inline">
            {file ? "Replace" : "Browse"}
          </span>
          <input
            ref={fileInput}
            id={ids.cv}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => takeFile(e.target.files?.[0])}
            aria-invalid={fileError ? true : undefined}
          />
        </label>
        {fileError && (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {fileError}
          </p>
        )}
      </div>

      <div>
        <p id={ids.titles} className={labelClass}>
          Jobs you want
        </p>
        <JobTitlePicker chosen={roles} full={roleLimit} labelId={ids.titles} onToggle={toggleRole} />
        <p className="mt-2.5 text-sm text-steel-deep" aria-live="polite">
          {roleLimit
            ? `That’s the most: ${MAX_ROLES} job titles. Remove one to choose another.`
            : roles.length > 0
              ? `${roles.length} of ${MAX_ROLES} chosen. Up to 3 more titles that fit your CV are searched too.`
              : "Choose up to 8: software, data, AI training, design, support, marketing, writing and more."}
        </p>
      </div>

      <fieldset>
        <legend className={labelClass}>Where</legend>
        <div className="flex flex-wrap gap-2.5">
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

      <div className="flex items-center justify-between gap-4 pt-1 sm:pt-4">
        <div>
          <p id={ids.remote} className="text-[15px] font-semibold text-ink">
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

      <div className="flex flex-col items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className={`inline-flex h-14 w-full items-center justify-center rounded-full bg-lemon px-8 text-[17px] font-semibold text-navy transition-[background-color,transform] duration-200 hover:bg-lemon-dark active:scale-[0.985] disabled:cursor-wait disabled:bg-lemon-dark ${focusRing}`}
        >
          {stage === "uploading"
            ? `Uploading CV… ${upload?.progress ?? 0}%`
            : stage === "starting"
              ? "Starting search…"
              : "Search jobs"}
        </button>
        <p className="text-center text-sm text-steel-deep">
          Searches {BOARDS.length} job boards worldwide. Results in about 10 seconds.
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {stage === "uploading" ? "Uploading CV" : stage === "starting" ? "Starting search" : ""}
      </p>
    </form>
  );
}
