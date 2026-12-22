"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  MAX_CV_BYTES,
  PRESET_ROLES,
  REGIONS,
  cvTypeFromName,
  sniffCvType,
  type CvMime,
} from "@/lib/validation";

type Stage = "idle" | "uploading" | "starting";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const inputClass = `w-full rounded-xl border border-steel bg-white px-4 py-3 text-base text-ink placeholder:text-steel-deep ${focusRing}`;

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Checks extension, size and the file's first bytes before anything is uploaded. */
async function checkCv(file: File): Promise<{ type: CvMime } | { error: string }> {
  const type = cvTypeFromName(file.name);
  if (!type) return { error: "Choose a PDF or DOCX file." };
  if (file.size === 0) return { error: "That file is empty." };
  if (file.size > MAX_CV_BYTES) return { error: `That file is ${formatSize(file.size)}. The limit is 5 MB.` };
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

export function SearchForm() {
  const router = useRouter();
  const ids = { name: useId(), email: useId(), cv: useId(), custom: useId(), error: useId() };
  const fileInput = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<{ file: File; type: CvMime } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([...PRESET_ROLES]);
  const [customRoles, setCustomRoles] = useState<string[]>([]);
  const [customDraft, setCustomDraft] = useState("");
  const [regions, setRegions] = useState<string[]>([...REGIONS]);
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const busy = stage !== "idle";

  async function onFileChange(selected: File | undefined) {
    setFile(null);
    setFileError(null);
    if (!selected) return;
    const result = await checkCv(selected);
    if ("error" in result) {
      setFileError(result.error);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile({ file: selected, type: result.type });
  }

  function toggle(list: string[], value: string, set: (v: string[]) => void) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function addCustomRole() {
    const role = customDraft.trim().replace(/\s+/g, " ");
    if (role.length < 2 || role.length > 60) return;
    const exists = [...PRESET_ROLES, ...customRoles].some((r) => r.toLowerCase() === role.toLowerCase());
    if (!exists) {
      setCustomRoles((c) => [...c, role]);
      setRoles((r) => [...r, role]);
    }
    setCustomDraft("");
  }

  function removeCustomRole(role: string) {
    setCustomRoles((c) => c.filter((r) => r !== role));
    setRoles((r) => r.filter((x) => x !== role));
  }

  function onCustomKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomRole();
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();

    if (!file) return setError(fileError ?? "Add your CV (PDF or DOCX, up to 5 MB).");
    if (roles.length === 0) return setError("Choose at least one role.");
    if (regions.length === 0) return setError("Choose at least one region.");

    try {
      setStage("uploading");
      setProgress(0);
      const signRes = await fetch("/api/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.file.name, contentType: file.type, size: file.file.size }),
      });
      const sign = await signRes.json();
      if (!signRes.ok) throw new Error(sign.error ?? "Upload failed.");

      await uploadToR2(sign.uploadUrl, file.file, file.type, setProgress).catch(() => {
        throw new Error("Your CV could not be uploaded. Check your connection and try again.");
      });

      setStage("starting");
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, cvKey: sign.key, roles, regions, remoteOnly }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The search could not start.");
      router.push(`/results/${data.searchId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStage("idle");
    }
  }

  const allRoles = [...PRESET_ROLES, ...customRoles];

  return (
    <form
      onSubmit={onSubmit}
      aria-describedby={error ? ids.error : undefined}
      className="rounded-2xl border border-steel bg-white p-5 shadow-soft sm:p-8"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.name} className="mb-2 block font-medium text-ink">
            Full name
          </label>
          <input id={ids.name} name="name" required maxLength={120} autoComplete="name" className={inputClass} />
        </div>
        <div>
          <label htmlFor={ids.email} className="mb-2 block font-medium text-ink">
            Email
          </label>
          <input
            id={ids.email}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor={ids.cv} className="mb-2 block font-medium text-ink">
          Your CV
        </label>
        <label
          htmlFor={ids.cv}
          className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-steel bg-glacier/40 px-4 py-5 transition-colors hover:bg-glacier has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy"
        >
          <span className="font-medium text-navy">
            {file ? file.file.name : "Choose a PDF or DOCX"}
          </span>
          <span className="text-sm text-steel-deep">
            {file ? `${formatSize(file.file.size)} · ready to upload` : "Up to 5 MB"}
          </span>
          <input
            ref={fileInput}
            id={ids.cv}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => onFileChange(e.target.files?.[0])}
            aria-invalid={fileError ? true : undefined}
          />
        </label>
        {fileError && (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {fileError}
          </p>
        )}
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 font-medium text-ink">Roles</legend>
        <div className="flex flex-wrap gap-2">
          {allRoles.map((role) => {
            const custom = customRoles.includes(role);
            return (
              <span key={role} className="inline-flex">
                <label className="relative">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={roles.includes(role)}
                    onChange={() => toggle(roles, role, setRoles)}
                  />
                  <span
                    className={`inline-flex min-h-11 cursor-pointer items-center border border-steel bg-white px-4 text-ink transition-colors peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy ${custom ? "rounded-l-full" : "rounded-full"}`}
                  >
                    {role}
                  </span>
                </label>
                {custom && (
                  <button
                    type="button"
                    onClick={() => removeCustomRole(role)}
                    aria-label={`Remove ${role}`}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-r-full border border-l-0 border-steel bg-white text-ink hover:bg-glacier ${focusRing}`}
                  >
                    <span aria-hidden>×</span>
                  </button>
                )}
              </span>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <label htmlFor={ids.custom} className="sr-only">
            Add another role
          </label>
          <input
            id={ids.custom}
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            onKeyDown={onCustomKey}
            maxLength={60}
            placeholder="Add another role, e.g. UX Writer"
            className={inputClass}
          />
          <button
            type="button"
            onClick={addCustomRole}
            className={`shrink-0 rounded-xl border border-navy bg-white px-4 font-medium text-navy hover:bg-glacier ${focusRing}`}
          >
            Add
          </button>
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-2 font-medium text-ink">Regions</legend>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((region) => (
            <label key={region} className="relative">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={regions.includes(region)}
                onChange={() => toggle(regions, region, setRegions)}
              />
              <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-steel bg-white px-4 text-ink transition-colors peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy">
                {region}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-glacier/60 px-4 py-3">
        <div>
          <p className="font-medium text-ink" id={`${ids.name}-remote`}>
            Remote only
          </p>
          <p className="text-sm text-steel-deep">Skip roles that need you in an office.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={remoteOnly}
          aria-labelledby={`${ids.name}-remote`}
          onClick={() => setRemoteOnly((v) => !v)}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors ${remoteOnly ? "border-navy bg-navy" : "border-steel bg-white"} ${focusRing}`}
        >
          <span
            aria-hidden
            className={`inline-block size-6 rounded-full transition-transform motion-reduce:transition-none ${remoteOnly ? "translate-x-7 bg-lemon" : "translate-x-1 bg-steel"}`}
          />
        </button>
      </div>

      {error && (
        <p id={ids.error} role="alert" className="mt-6 rounded-xl border border-danger bg-white px-4 py-3 font-medium text-danger">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className={`mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-lemon px-8 text-lg font-semibold text-navy transition-colors hover:bg-lemon-dark disabled:cursor-wait disabled:bg-lemon-dark sm:w-auto ${focusRing}`}
      >
        {stage === "uploading"
          ? `Uploading CV… ${progress}%`
          : stage === "starting"
            ? "Starting search…"
            : "Search"}
      </button>
      <p className="sr-only" aria-live="polite">
        {stage === "uploading" ? `Uploading CV, ${progress} percent` : stage === "starting" ? "Starting search" : ""}
      </p>
    </form>
  );
}
