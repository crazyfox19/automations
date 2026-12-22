import { z } from "zod";

export const MAX_CV_BYTES = 5 * 1024 * 1024;

export const CV_TYPES = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
} as const;

export type CvMime = keyof typeof CV_TYPES;

export const PRESET_ROLES = ["Front-end Developer", "Storytelling Designer"] as const;
export const REGIONS = ["Nigeria", "International"] as const;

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
    .array(z.string().trim().min(2).max(60))
    .min(1, "Choose at least one role")
    .max(8)
    .transform((r) => [...new Set(r)]),
  regions: z
    .array(z.enum(REGIONS, { error: "Choose Nigeria, International, or both" }))
    .min(1, "Choose at least one region")
    .transform((r) => [...new Set(r)]),
  remoteOnly: z.boolean(),
});

export type SearchInput = z.infer<typeof searchSchema>;
