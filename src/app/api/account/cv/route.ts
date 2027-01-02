import { deleteAllCvs, dropUnusedCv, moveNewestSearch, setSavedCv } from "@/lib/account-cv";
import { CV_CHECK_ERRORS, checkUploadedCv, mayUseCv } from "@/lib/cv-file";
import { db, lockUser } from "@/lib/db";
import { headObject } from "@/lib/r2";
import { addCvWithinLimit } from "@/lib/limits";
import { getAccount, signInFirst } from "@/lib/session";
import { CV_LIMIT_REACHED, saveCvSchema } from "@/lib/validation";

// The CV saved on the account, from the dashboard: POST saves an uploaded file ("Replace CV"), DELETE removes it.

export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return signInFirst();
  const parsed = saveCvSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Upload your CV again." }, { status: 400 });
  const { cvKey: key, cvName: name } = parsed.data;

  const check = (await mayUseCv(key, account.id)) ? await checkUploadedCv(key) : "missing";
  if (check !== "ok") return Response.json({ error: CV_CHECK_ERRORS[check] }, { status: 400 });
  if (!(await addCvWithinLimit(account, key))) {
    await dropUnusedCv(account.id, key);
    return Response.json({ error: CV_LIMIT_REACHED }, { status: 429 });
  }
  const replaced = await db().$transaction(async (tx) => {
    await lockUser(tx, account.id);
    // Checked again under the lock: "Delete CV" in another tab may have just removed the file.
    const file = await headObject(key);
    if (!file) return undefined;
    await moveNewestSearch(tx, account.id, key);
    return setSavedCv(tx, account.id, { key, name, size: file.size });
  });
  if (replaced === undefined) return Response.json({ error: CV_CHECK_ERRORS.missing }, { status: 400 });
  await dropUnusedCv(account.id, replaced);
  return Response.json({ ok: true });
}

export async function DELETE() {
  const account = await getAccount();
  if (!account) return signInFirst();
  try {
    await deleteAllCvs(account.id);
  } catch (error) {
    console.error("delete CV failed", error);
    return Response.json({ error: "Your CV could not be deleted. Try again." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
