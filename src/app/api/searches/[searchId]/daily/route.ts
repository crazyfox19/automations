import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { DAILY_NEEDS_CV, cvStillThere } from "@/lib/account-cv";
import { db } from "@/lib/db";

// The "Stop daily emails" page. The 07:00 run follows each person's newest search, so the setting is
// saved on all of that person's searches (same email): a link in an older email still works.
// A new search starts with daily emails on.

const bodySchema = z.object({ on: z.boolean() });

const notFound = () => NextResponse.json({ error: "Search not found." }, { status: 404 });

async function emailOf(searchId: string) {
  if (!z.uuid().safeParse(searchId).success) return null;
  const search = await db().search.findUnique({ where: { id: searchId }, select: { email: true } });
  return search?.email ?? null;
}

/** The search the 07:00 run uses. Plain lower() as in n8n: Prisma's insensitive match reads "_" as any letter. */
async function newestOf(email: string) {
  const [newest] = await db().$queryRaw<{ cv_key: string; daily_emails: boolean }[]>`
    SELECT cv_key, daily_emails FROM searches WHERE lower(email) = lower(${email}) ORDER BY created_at DESC LIMIT 1`;
  return newest;
}

export async function GET(_request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  const newest = await newestOf(email);
  const on = newest?.daily_emails ?? true;
  // After "Delete CV" the daily run has nothing to match, so it can't be turned on until the next search.
  const needsCv = !on && newest !== undefined && !(await cvStillThere(newest.cv_key));
  return NextResponse.json({ on, needsCv }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });

  if (body.data.on) {
    const newest = await newestOf(email);
    if (newest && !(await cvStillThere(newest.cv_key))) return NextResponse.json({ error: DAILY_NEEDS_CV }, { status: 409 });
  }
  await db().$executeRaw`
    UPDATE searches SET daily_emails = ${body.data.on}, updated_at = now() WHERE lower(email) = lower(${email})`;
  return NextResponse.json({ on: body.data.on }, { headers: { "Cache-Control": "no-store" } });
}
