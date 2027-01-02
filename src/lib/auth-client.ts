// Browser side of signing in with an email and a password: calls to Better Auth's own routes.

export const NO_MATCH = "That email and password don’t match.";
export const RESET_SENT = "If that email has an account, we’ve sent a link.";

type Answer = { ok: true } | { ok: false; code: string; error: string };

export async function authPost(path: string, body: object): Promise<Answer> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    const { code = "" } = (await res.json().catch(() => ({}))) as { code?: string };
    const error = res.status === 429 ? "Too many tries. Wait a minute, then try again." : "That didn’t work. Try again in a minute.";
    return { ok: false, code: res.status === 429 ? "RATE_LIMIT" : code, error };
  } catch {
    return { ok: false, code: "NETWORK", error: "We couldn’t reach the site. Check your connection and try again." };
  }
}

/** The address a link was just sent to, for the next page. Kept in this tab, out of the page's address. */
const SENT_TO = "link-sent-to";
export function rememberSentTo(email: string) {
  try {
    sessionStorage.setItem(SENT_TO, email);
  } catch {
    // Storage is off: the next page asks for the email instead.
  }
}
export function sentTo() {
  try {
    return sessionStorage.getItem(SENT_TO) ?? "";
  } catch {
    return "";
  }
}
