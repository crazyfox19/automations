import { z } from "zod";
import { findJobTitle } from "./job-titles";

export const MAX_CV_BYTES = 5 * 1024 * 1024;

/** The CV object key the upload step hands out (src/app/api/upload-url). */
export const CV_KEY = /^cvs\/[0-9a-f-]{36}\.(pdf|docx|jpg|png)$/;

export const CV_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;

export type CvMime = keyof typeof CV_TYPES;

/** For the file picker. .doc is there so that picking one says what to do instead of being greyed out. */
export const CV_ACCEPT = [".pdf,.docx,.jpg,.jpeg,.png,.doc,application/msword", ...Object.keys(CV_TYPES)].join(",");

export const CV_INVALID = "That file is not a valid PDF, DOCX, JPG or PNG of 5 MB or less.";

/** The end of every "We couldn't read your CV" message. */
export const OR_WORD = "Or upload the Word version.";

/** Shown by the form and the search route: without a CV, a place is the only way to know where someone can work. */
export const SAVED_CV_GONE = "Your saved CV was deleted. Pick a file, or press Search jobs again to search without a CV.";

export const PLACE_NEEDED = "Add at least one place, so we know where you can work.";

export const MAX_ROLES = 8;
export const MAX_LOCATIONS = 8;

/** Per person and day (midnight to midnight in Lagos). */
export const DAILY_SEARCH_LIMIT = 5;

export const DAILY_LETTER_LIMIT = 5;

export const DAILY_CV_LIMIT = 10;

export const DAILY_CHECK_LIMIT = 3;

export const CV_LIMIT_REACHED = `You’ve added ${DAILY_CV_LIMIT} CVs today. Try again after midnight.`;

/** Jobs scoring below this are kept for the record but not shown or emailed. */
export const MIN_SCORE = 50;

// The results page loads the top jobs and adds a page more on request, so the 15-second refresh stays small.
export const JOBS_PAGE = 40;
export const JOBS_MAX = 1000;
export const jobsLimitSchema = z.coerce.number().int().min(1).max(JOBS_MAX).catch(JOBS_PAGE);

/** Detects PDF ("%PDF-"), DOCX (a ZIP: "PK\x03\x04"), JPG or PNG from a file's first 8 bytes. */
export function sniffCvType(bytes: Uint8Array): CvMime | null {
  const starts = (signature: number[]) => signature.every((b, i) => bytes[i] === b);
  const pdf = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const zip = [0x50, 0x4b, 0x03, 0x04];
  if (starts(pdf)) return "application/pdf";
  if (starts(zip)) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  return null;
}

/** Picks the type from the file extension; browsers often leave file.type empty for DOCX. */
export function cvTypeFromName(fileName: string): CvMime | null {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "pdf") return "application/pdf";
  if (ext === "docx")
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  return null;
}

/** "PDF", "DOCX", "JPG" or "PNG", for the badge beside a file's name. */
export function cvBadge(fileName: string) {
  const type = cvTypeFromName(fileName);
  return type ? CV_TYPES[type].toUpperCase() : "CV";
}

export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.enum(Object.keys(CV_TYPES) as [CvMime, ...CvMime[]]),
  size: z.number().int().positive().max(MAX_CV_BYTES),
});

const cvNameSchema = z.string().trim().min(1).max(200);

/** "Replace CV" on the dashboard. */
export const saveCvSchema = z.object({ cvKey: z.string().regex(CV_KEY), cvName: cvNameSchema });

export const searchSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  // A newly uploaded CV. Left out to use the one saved on the account, whose key only the server knows, or none.
  cvKey: z.string().regex(CV_KEY, "Upload your CV again").optional(),
  // The form showed a saved CV. If it has been deleted since, the person is asked first.
  useSavedCv: z.boolean().optional(),
  cvName: cvNameSchema.optional(),
  /** "Save this CV to my account": only for a newly uploaded CV. */
  saveCv: z.boolean().default(false),
  // Labels from the drop-down (src/lib/job-titles.json), stored in the list's own spelling.
  roles: z
    .array(
      z
        .string()
        .max(80)
        .refine((label) => findJobTitle(label) !== null, "Choose each job title from the list.")
        .transform((label) => findJobTitle(label)!.label),
    )
    .min(1, "Choose at least one job title")
    .max(MAX_ROLES, `Choose up to ${MAX_ROLES} job titles`)
    .transform((labels) => [...new Set(labels)]),
  // Ids of places picked from the suggestions (src/lib/places.ts). Empty means anywhere in the world.
  places: z
    .array(z.string().regex(/^(c|r|p):[A-Za-z0-9.]{1,20}$/, "Pick each place from the suggestions."))
    .max(MAX_LOCATIONS, `Add up to ${MAX_LOCATIONS} places`)
    .default([])
    .transform((ids) => [...new Set(ids)]),
  remoteOnly: z.boolean().default(false),
});

export type SearchInput = z.infer<typeof searchSchema>;

export const LETTER_KINDS = ["email", "letter"] as const;
export type LetterKind = (typeof LETTER_KINDS)[number];

/** `again` writes a new one where one exists, and uses a letter. */
export const letterSchema = z.object({ jobId: z.uuid(), kind: z.enum(LETTER_KINDS), again: z.boolean().default(false) });

export const cvReadSchema = z.object({ cvKey: z.string().regex(CV_KEY) });

/** The only rule for a password. */
export const MIN_PASSWORD = 10;
/** A limit on the work of scrambling it, far above what anyone types. */
export const MAX_PASSWORD = 128;

/** What is wrong with a new password, or null. */
export function passwordProblem(password: string) {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (password.length > MAX_PASSWORD) return `Use ${MAX_PASSWORD} characters or fewer.`;
  return null;
}

/** "Create an account". Nothing else may be sent, so a request can't set other fields of the account. */
export const signUpSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter your name.").max(120, "Use a shorter name."),
  email: z.string().trim().toLowerCase().pipe(z.email("Check the email address.")),
  password: z.string().refine((p) => passwordProblem(p) === null, `Use ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`),
});
