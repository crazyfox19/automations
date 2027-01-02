import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { dailyEnd } from "@/lib/daily-end";
import { db } from "@/lib/db";

// The "Stop daily emails" page. The 07:00 run follows each person's newest search, so the setting is
// saved on all of that person's searches (same email): a link in an older email still works.
// A new search starts with daily emails on, for 30 days.

const bodySchema = z.object({ on: z.boolean() });

const notFound = () => NextResponse.json({ error: "Search not found." }, { status: 404 });

async function emailOf(searchId: string) {
  if (!z.uuid().safeParse(searchId).success) return null;
  const search = await db().search.findUnique({ where: { id: searchId }, select: { email: true } });
  return search?.email ?? null;
}

/** The search the 07:00 run uses. Plain lower() as in n8n: Prisma's insensitive match reads "_" as any letter. */
async function newestOf(email: string) {
  const [newest] = await db().$queryRaw<{ daily_emails: boolean; created_at: Date }[]>`
    SELECT daily_emails, created_at FROM searches WHERE lower(email) = lower(${email}) ORDER BY created_at DESC LIMIT 1`;
  return { on: newest?.daily_emails ?? true, ...(newest && dailyEnd(newest.created_at)) };
}

export async function GET(_request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  return NextResponse.json(await newestOf(email), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });

  const { ended, date } = await newestOf(email);
  // Turning it on would do nothing: the run skips a search this old.
  if (body.data.on && ended) return NextResponse.json({ on: false, ended, date }, { status: 409 });
  await db().$executeRaw`
    UPDATE searches SET daily_emails = ${body.data.on}, updated_at = now() WHERE lower(email) = lower(${email})`;
  return NextResponse.json({ on: body.data.on, ended, date }, { headers: { "Cache-Control": "no-store" } });
}
