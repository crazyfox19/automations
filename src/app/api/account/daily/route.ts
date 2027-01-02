import { z } from "zod";
import { db, lockUser } from "@/lib/db";
import { getAccount, signInFirst } from "@/lib/session";

// The daily email switch on the dashboard and in Settings, and "Stop emails" on the newest search's row: the same
// setting as the /stop page, for this person's searches. The row sends its search, which must still be the newest.

const bodySchema = z.object({ on: z.boolean(), searchId: z.uuid().optional() });

export async function POST(request: Request) {
  const account = await getAccount();
  if (!account) return signInFirst();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send { on: true } or { on: false }." }, { status: 400 });
  const { on, searchId } = body.data;

  const saved = await db().$transaction(async (tx) => {
    // A new search takes the same lock, so it can't become the newest between the check and the change.
    await lockUser(tx, account.id);
    if (searchId) {
      const newest = await tx.search.findFirst({
        where: { userId: account.id },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (newest?.id !== searchId) return false;
    }
    await tx.search.updateMany({ where: { userId: account.id }, data: { dailyEmails: on } });
    return true;
  });
  if (!saved) return Response.json({ error: "A newer search now gets the daily email." }, { status: 409 });
  return Response.json({ on });
}
