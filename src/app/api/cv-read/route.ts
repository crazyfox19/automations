import { NextResponse } from "next/server";
import { CV_CHECK_ERRORS, checkUploadedCv, mayUseCv } from "@/lib/cv-file";
import { dropUnusedCv } from "@/lib/account-cv";
import { addCvWithinLimit } from "@/lib/limits";
import { callN8n } from "@/lib/n8n";
import { getAccount, signInFirst } from "@/lib/session";
import { CV_LIMIT_REACHED, cvReadSchema } from "@/lib/validation";

// Called as soon as a CV finishes uploading, so n8n reads it while the person fills in the rest of the form.
// The search reads the CV itself when this didn't run, so a failure here only costs a few seconds.
export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return signInFirst();

  const parsed = cvReadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Upload your CV again." }, { status: 400 });
  }
  const { cvKey } = parsed.data;

  if (!process.env.N8N_WEBHOOK_URL) {
    console.error("N8N_WEBHOOK_URL is not set");
    return NextResponse.json({ error: "Search is not available right now." }, { status: 500 });
  }

  if (!(await mayUseCv(cvKey, account.id))) {
    return NextResponse.json({ error: CV_CHECK_ERRORS.missing }, { status: 400 });
  }
  const check = await checkUploadedCv(cvKey);
  if (check !== "ok") {
    return NextResponse.json({ error: CV_CHECK_ERRORS[check] }, { status: 400 });
  }

  if (!(await addCvWithinLimit(account, cvKey))) {
    await dropUnusedCv(account.id, cvKey);
    return NextResponse.json({ error: CV_LIMIT_REACHED }, { status: 429 });
  }

  try {
    const res = await callN8n("cv-read", { cvKey }, 15_000);
    if (!res.ok) console.error("n8n cv-read answered", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("n8n cv-read call failed", error);
  }
  return NextResponse.json({ ok: true }, { status: 202 });
}
