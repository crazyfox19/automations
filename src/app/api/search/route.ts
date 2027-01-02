import { NextResponse } from "next/server";
import { dropUnusedCv, savedCvKey } from "@/lib/account-cv";
import { db } from "@/lib/db";
import { CV_CHECK_ERRORS, checkUploadedCv, mayUseCv } from "@/lib/cv-file";
import { createSearchWithinLimit } from "@/lib/limits";
import { callN8n } from "@/lib/n8n";
import { resolvePlaces } from "@/lib/places";
import { presignDownload } from "@/lib/r2";
import { getAccount, signInFirst } from "@/lib/session";
import { CV_LIMIT_REACHED, PLACE_NEEDED, SAVED_CV_GONE, searchSchema } from "@/lib/validation";

// Step 2 of 2: check the uploaded CV, if there is one, save the search, hand off to n8n.
export async function POST(request: Request) {
  // The matches go to the account's email, never to one sent with the request.
  const account = await getAccount();
  if (!account) return signInFirst();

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

  if (!process.env.N8N_WEBHOOK_URL) {
    console.error("N8N_WEBHOOK_URL is not set");
    return NextResponse.json({ error: "Search is not available right now." }, { status: 500 });
  }

  // A newly uploaded CV, or the one saved on the account: then the key comes from the account, never the request.
  // With neither, the search matches on titles and places only.
  const cvKey = input.cvKey ?? (await savedCvKey(account.id));
  if (cvKey) {
    if (!(await mayUseCv(cvKey, account.id))) {
      return NextResponse.json({ error: CV_CHECK_ERRORS.missing, badCv: true }, { status: 400 });
    }
    // The object must exist, be within the size limit, and really be a PDF, DOCX, JPG or PNG.
    const check = await checkUploadedCv(cvKey);
    if (check !== "ok") {
      return NextResponse.json({ error: CV_CHECK_ERRORS[check], badCv: true }, { status: 400 });
    }
  } else if (input.useSavedCv) {
    return NextResponse.json({ error: SAVED_CV_GONE, badCv: true }, { status: 400 });
  } else if (places.length === 0) {
    return NextResponse.json({ error: PLACE_NEEDED }, { status: 400 });
  }

  const saveCv = input.saveCv && input.cvKey ? { key: input.cvKey, name: input.cvName ?? "CV" } : null;
  const { search, replacedCv, quota, cvLimit } = await createSearchWithinLimit(
    account,
    { name: input.name, cvKey, roles: input.roles, locations, places, remoteOnly: input.remoteOnly },
    saveCv,
    input.cvKey !== undefined,
  );
  if (cvLimit) {
    await dropUnusedCv(account.id, cvKey);
    return NextResponse.json({ error: CV_LIMIT_REACHED, badCv: true }, { status: 429 });
  }
  if (!search && !quota) {
    return NextResponse.json({ error: CV_CHECK_ERRORS.missing, badCv: true }, { status: 400 });
  }
  if (!search) {
    return NextResponse.json({ error: "That’s your 5 searches for today.", ...quota }, { status: 429 });
  }

  await dropUnusedCv(account.id, replacedCv);

  let status: "sent" | "failed" = "failed";
  try {
    const res = await callN8n(
      "job-search",
      {
        searchId: search.id,
        ...(cvKey && { cvUrl: await presignDownload(cvKey) }),
        email: account.email,
        roles: input.roles,
        locations,
        places,
        remoteOnly: input.remoteOnly,
        name: input.name,
      },
      // n8n answers at once when warm, but can take 10+ seconds right after a restart.
      30_000,
    );
    if (res.ok) status = "sent";
    else console.error("n8n webhook answered", res.status, await res.text().catch(() => ""));
  } catch (error) {
    console.error("n8n webhook call failed", error);
  }

  await db().search.update({ where: { id: search.id }, data: { status, counted: status === "sent" } });

  if (status === "failed") {
    return NextResponse.json(
      { error: "Your search was saved but could not start. Try again in a minute.", searchId: search.id },
      { status: 502 },
    );
  }
  return NextResponse.json({ searchId: search.id });
}
