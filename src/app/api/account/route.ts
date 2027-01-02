import { headers } from "next/headers";
import { deleteAccount } from "@/lib/account-delete";
import { auth } from "@/lib/auth";
import { getAccount, signInFirst } from "@/lib/session";

/** "Delete my account" in Settings. */
export async function DELETE() {
  const account = await getAccount();
  if (!account) return signInFirst();
  try {
    await deleteAccount(account.id);
  } catch (error) {
    console.error("delete account failed", error);
    return Response.json({ error: "Couldn’t delete your account. Try again." }, { status: 502 });
  }
  const answer = Response.json({ ok: true });
  try {
    // The session is gone; this clears its cookies.
    const { headers: cleared } = await auth().api.signOut({ headers: await headers(), returnHeaders: true });
    for (const cookie of cleared.getSetCookie()) answer.headers.append("Set-Cookie", cookie);
  } catch (error) {
    console.error("clearing the cookies of a deleted account failed", error);
  }
  return answer;
}
