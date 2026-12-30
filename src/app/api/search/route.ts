import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CV_CHECK_ERRORS, checkUploadedCv } from "@/lib/cv-file";
import { resolvePlaces } from "@/lib/places";
import { presignDownload } from "@/lib/r2";
import { searchSchema } from "@/lib/validation";

// Step 2 of 2: check the uploaded CV, save the search, hand off to n8n.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Check the form and try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  const input = parsed.data;

  // Each place must be one of the suggestions, so n8n gets its country code.
  const places = resolvePlaces(input.places);
  if (!places) {
    return NextResponse.json({ error: "Pick each place from the suggestions." }, { status: 400 });
  }
  const locations = places.map((p) => p.label);

  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) {
    console.error("N8N_WEBHOOK_URL is not set");
    return NextResponse.json({ error: "Search is not available right now." }, { status: 500 });
  }

  // The object must exist, be within the size limit, and really be a PDF or DOCX.
  const check = await checkUploadedCv(input.cvKey);
  if (check !== "ok") {
    return NextResponse.json({ error: CV_CHECK_ERRORS[check] }, { status: 400 });
  }

  const search = await db().search.create({
    data: {
      name: input.name,
      email: input.email,
      cvKey: input.cvKey,
      roles: input.roles,
      locations,
      places,
      remoteOnly: input.remoteOnly,
    },
  });

  let status: "sent" | "failed" = "failed";
  try {
    const cvUrl = await presignDownload(input.cvKey);
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        searchId: search.id,
        cvUrl,
        email: input.email,
        roles: input.roles,
        locations,
        places,
        remoteOnly: input.remoteOnly,
        name: input.name,
      }),
      // n8n answers at once when warm, but can take 10+ seconds right after a restart.
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) status = "sent";
    else console.error("n8n webhook answered", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("n8n webhook call failed", error);
  }

  await db().search.update({ where: { id: search.id }, data: { status } });

  if (status === "failed") {
    return NextResponse.json(
      { error: "Your search was saved but could not start. Try again in a minute.", searchId: search.id },
      { status: 502 },
    );
  }
  return NextResponse.json({ searchId: search.id });
}
