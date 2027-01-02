import { z } from "zod";
import { dailyEnd } from "@/lib/daily-end";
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
    const newest = await tx.search.findFirst({
      where: { userId: account.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
    });
    if (searchId && newest?.id !== searchId) return "newer";
    // Turning it on would do nothing: the run skips a search this old.
    if (on && newest && dailyEnd(newest.createdAt).ended) return "ended";
    await tx.search.updateMany({ where: { userId: account.id }, data: { dailyEmails: on } });
    return "saved";
  });
  if (saved === "newer") return Response.json({ error: "A newer search now gets the daily email." }, { status: 409 });
  if (saved === "ended") {
    return Response.json({ ended: true, error: "These emails have ended. Search again to restart them." }, { status: 409 });
  }
  return Response.json({ on });
}
