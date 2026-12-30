import { NextResponse } from "next/server";
import { CV_CHECK_ERRORS, checkUploadedCv } from "@/lib/cv-file";
import { cvReadSchema } from "@/lib/validation";

// Called as soon as a CV finishes uploading, so n8n reads it while the person fills in the rest of the form.
// The search reads the CV itself when this didn't run, so a failure here only costs a few seconds.
export async function POST(request: Request) {
  const parsed = cvReadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Upload your CV again." }, { status: 400 });
  }
  const { cvKey } = parsed.data;

  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) {
    console.error("N8N_WEBHOOK_URL is not set");
    return NextResponse.json({ error: "Search is not available right now." }, { status: 500 });
  }

  const check = await checkUploadedCv(cvKey);
  if (check !== "ok") {
    return NextResponse.json({ error: CV_CHECK_ERRORS[check] }, { status: 400 });
  }

  try {
    // Same n8n host as the search webhook: …/webhook/job-search becomes …/webhook/cv-read.
    const res = await fetch(new URL("cv-read", webhookUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cvKey }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error("n8n cv-read answered", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("n8n cv-read call failed", error);
  }
  return NextResponse.json({ ok: true }, { status: 202 });
}
