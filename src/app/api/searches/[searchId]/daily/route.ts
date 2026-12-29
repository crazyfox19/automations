import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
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

export async function GET(_request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  const newest = await db().search.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    orderBy: { createdAt: "desc" },
    select: { dailyEmails: true },
  });
  return NextResponse.json({ on: newest?.dailyEmails ?? true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: RouteContext<"/api/searches/[searchId]/daily">) {
  const email = await emailOf((await params).searchId);
  if (!email) return notFound();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });

  await db().search.updateMany({
    where: { email: { equals: email, mode: "insensitive" } },
    data: { dailyEmails: body.data.on },
  });
  return NextResponse.json({ on: body.data.on }, { headers: { "Cache-Control": "no-store" } });
}
