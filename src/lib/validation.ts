import { z } from "zod";

export const MAX_CV_BYTES = 5 * 1024 * 1024;

export const CV_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
} as const;

export type CvMime = keyof typeof CV_TYPES;

/** Starting chips in the form. People can add any other job title. */
export const STARTER_ROLES = ["Software Engineer", "Data Analyst"] as const;
/** Quick picks offered under the job title box. */
export const SUGGESTED_ROLES = [
  "Frontend Developer",
  "Backend Engineer",
  "Product Designer",
  "Product Manager",
  "DevOps Engineer",
  "QA Engineer",
  "Data Scientist",
  "Security Engineer",
] as const;
export const MAX_ROLES = 8;
export const MAX_LOCATIONS = 8;

// The results page loads the top jobs and adds a page more on request, so the 15-second refresh stays small.
export const JOBS_PAGE = 50;
export const JOBS_MAX = 1000;
export const jobsLimitSchema = z.coerce.number().int().min(1).max(JOBS_MAX).catch(JOBS_PAGE);

/** Trims, collapses spaces and drops case-insensitive duplicates. */
function uniqueText(list: string[]) {
  const seen = new Set<string>();
  return list
    .map((v) => v.trim().replace(/\s+/g, " "))
    .filter((v) => {
      const key = v.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Detects PDF ("%PDF-") or DOCX (a ZIP: "PK\x03\x04") from a file's first bytes. */
export function sniffCvType(bytes: Uint8Array): CvMime | null {
  const pdf = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const zip = [0x50, 0x4b, 0x03, 0x04];
  if (pdf.every((b, i) => bytes[i] === b)) return "application/pdf";
  if (zip.every((b, i) => bytes[i] === b))
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

/** Picks the type from the file extension; browsers often leave file.type empty for DOCX. */
export function cvTypeFromName(fileName: string): CvMime | null {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "pdf") return "application/pdf";
  if (ext === "docx")
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.enum(Object.keys(CV_TYPES) as [CvMime, ...CvMime[]]),
  size: z.number().int().positive().max(MAX_CV_BYTES),
});

export const searchSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.email("Enter a valid email").max(254),
  cvKey: z.string().regex(/^cvs\/[0-9a-f-]{36}\.(pdf|docx)$/, "Upload your CV again"),
  roles: z
    .array(z.string().trim().min(2, "Job titles need at least 2 letters").max(60))
    .min(1, "Add at least one job title")
    .max(MAX_ROLES, `Add up to ${MAX_ROLES} job titles`)
    .transform(uniqueText),
  // Ids of places picked from the suggestions (src/lib/places.ts). Empty means anywhere in the world.
  places: z
    .array(z.string().regex(/^(c|r|p):[A-Za-z0-9.]{1,20}$/, "Pick each place from the suggestions."))
    .max(MAX_LOCATIONS, `Add up to ${MAX_LOCATIONS} places`)
    .default([])
    .transform((ids) => [...new Set(ids)]),
  remoteOnly: z.boolean().default(false),
});

export type SearchInput = z.infer<typeof searchSchema>;
