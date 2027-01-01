import { z } from "zod";
import { DAILY_NEEDS_CV, cvStillThere } from "@/lib/account-cv";
import { db } from "@/lib/db";
import { getAccount, signInFirst } from "@/lib/session";

// The dashboard's "Daily email" switch: the same setting as the /stop page, for this person's searches.

const bodySchema = z.object({ on: z.boolean() });

export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return signInFirst();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });

  if (body.data.on) {
    const newest = await db().search.findFirst({
      where: { userId: account.id },
      orderBy: { createdAt: "desc" },
      select: { cvKey: true },
    });
    if (!newest || !(await cvStillThere(newest.cvKey))) return Response.json({ error: DAILY_NEEDS_CV }, { status: 409 });
  }
  await db().search.updateMany({ where: { userId: account.id }, data: { dailyEmails: body.data.on } });
  return Response.json({ on: body.data.on });
}
