import { z } from "zod";
import { db } from "@/lib/db";
import { getAccount, signInFirst } from "@/lib/session";

// The daily email switch on the dashboard and in Settings: the same setting as the /stop page, for this person's searches.

const bodySchema = z.object({ on: z.boolean() });

export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return signInFirst();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });

  await db().search.updateMany({ where: { userId: account.id }, data: { dailyEmails: body.data.on } });
  return Response.json({ on: body.data.on });
}
