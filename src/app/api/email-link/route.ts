import { redirect } from "next/navigation";
import { getAccount } from "@/lib/session";

// Where Better Auth sends someone after checking a link from one of our emails: the next page, or "link expired".
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const reset = query.get("for") === "reset";
  const token = query.get("token");
  if (query.has("error") || (reset && !token)) redirect(`/link-expired?for=${reset ? "reset" : "confirm"}`);
  if (reset) redirect(`/new-password?token=${encodeURIComponent(token!)}`);
  // Confirming signs the person in. Pressed again later, on another device, they still have to sign in.
  redirect((await getAccount()) ? "/#search" : "/sign-in?use=email&done=confirmed");
}
