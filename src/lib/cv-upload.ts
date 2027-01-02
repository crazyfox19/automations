import { CV_LIMIT_REACHED, MAX_CV_BYTES, cvTypeFromName, sniffCvType, type CvMime } from "./validation";

// Browser side of a CV upload, shared by the search form and the dashboard.

export function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Checks extension, size and the file's first bytes before anything is uploaded. */
export async function checkCv(file: File): Promise<{ type: CvMime } | { error: string }> {
  const type = cvTypeFromName(file.name);
  if (/\.doc$/i.test(file.name)) return { error: "Save it as .docx or PDF, then upload it again." };
  if (!type) return { error: "Choose a PDF, Word (DOCX), JPG or PNG file." };
  if (file.size === 0) return { error: "That file is empty." };
  if (file.size > MAX_CV_BYTES) return { error: `That file is ${formatSize(file.size)}. The limit is 5 MB.` };
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (sniffCvType(head) !== type) return { error: "That file is not a valid PDF, DOCX, JPG or PNG." };
  return { type };
}

/** The AI model that reads pictures takes none over about 5 MB once encoded, or longer than 8,000 pixels on a side. */
const PICTURE = { bytes: 3_500_000, side: 7_900, pixels: 12_000_000 };

/** A big photo made small enough to be read, as a JPG. Any other file, or one the browser can't redraw, as it is. */
async function readable(file: File, type: CvMime): Promise<{ file: File; type: CvMime }> {
  const same = { file, type };
  if (type !== "image/jpeg" && type !== "image/png") return same;
  try {
    const picture = await createImageBitmap(file);
    const { width, height } = picture;
    const scale = Math.min(1, PICTURE.side / Math.max(width, height), Math.sqrt(PICTURE.pixels / (width * height)));
    if (scale === 1 && file.size <= PICTURE.bytes) return same;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) return same;
    // A see-through PNG would turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob && blob.size <= PICTURE.bytes) {
        return { file: new File([blob], `${file.name.replace(/\.[^.]*$/, "").slice(0, 190)}.jpg`), type: "image/jpeg" };
      }
    }
    return same;
  } catch {
    return same;
  }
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
export async function uploadCv(picked: File, pickedType: CvMime, onProgress: (pct: number) => void): Promise<string> {
  const { file, type } = await readable(picked, pickedType);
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
