import { db } from "./db";
import { deleteObject, headObject, readFirstBytes } from "./r2";
import { CV_TYPES, MAX_CV_BYTES, sniffCvType } from "./validation";

/**
 * Checks an uploaded CV: the object exists, is 5 MB or less, and really is the PDF or DOCX its key says.
 * A file that fails the check is deleted.
 */
export async function checkUploadedCv(key: string): Promise<"ok" | "missing" | "invalid"> {
  const head = await headObject(key);
  if (!head) return "missing";
  const sniffed = sniffCvType(await readFirstBytes(key));
  if (head.size > MAX_CV_BYTES || !sniffed || CV_TYPES[sniffed] !== key.split(".").pop()) {
    await deleteObject(key).catch(() => {});
    return "invalid";
  }
  return "ok";
}

/** False when this CV already belongs to someone else (uploaded by them, on a search or saved to their account), so a key can't be used to reach another person's CV. */
export async function mayUseCv(key: string, userId: string) {
  const [search, user, upload] = await Promise.all([
    db().search.findFirst({
      where: { cvKey: key, OR: [{ userId: null }, { userId: { not: userId } }] },
      select: { id: true },
    }),
    db().user.findFirst({ where: { cvKey: key, id: { not: userId } }, select: { id: true } }),
    db().cvUpload.findFirst({ where: { cvKey: key, userId: { not: userId } }, select: { id: true } }),
  ]);
  return !search && !user && !upload;
}

export const CV_CHECK_ERRORS = {
  missing: "We could not find your CV. Upload it again.",
  invalid: "That file is not a valid PDF or DOCX of 5 MB or less.",
} as const;
