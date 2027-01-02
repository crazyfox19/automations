import { CV_LIMIT_REACHED, MAX_CV_BYTES, cvTypeFromName, sniffCvType, type CvMime } from "./validation";

// Browser side of a CV upload, shared by the search form and the dashboard.

export function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Checks extension, size and the file's first bytes before anything is uploaded. */
export async function checkCv(file: File): Promise<{ type: CvMime } | { error: string }> {
  const type = cvTypeFromName(file.name);
  if (!type) return { error: "Choose a PDF or DOCX file." };
  if (file.size === 0) return { error: "That file is empty." };
  if (file.size > MAX_CV_BYTES) return { error: `That file is ${formatSize(file.size)}. The limit is 5 MB.` };
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (sniffCvType(head) !== type) return { error: "That file is not a valid PDF or DOCX." };
  return { type };
}

function putFile(url: string, file: File, type: string, onProgress: (pct: number) => void) {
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

/** The session has ended; the person has to sign in again. */
export class SignedOutError extends Error {}

/** No more CVs today. */
export class CvLimitError extends Error {}

/** Uploads a checked CV straight to storage and returns its key. */
export async function uploadCv(file: File, type: CvMime, onProgress: (pct: number) => void): Promise<string> {
  const res = await fetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: file.name, contentType: type, size: file.size }),
  });
  const sign = await res.json().catch(() => ({}));
  if (res.status === 401) throw new SignedOutError("Sign in to search.");
  if (res.status === 429) throw new CvLimitError(sign.error ?? CV_LIMIT_REACHED);
  if (!res.ok) throw new Error(sign.error ?? "Your CV could not be uploaded. Try again.");
  await putFile(sign.uploadUrl, file, type, onProgress).catch(() => {
    throw new Error("Your CV could not be uploaded. Check your connection and try again.");
  });
  return sign.key;
}
