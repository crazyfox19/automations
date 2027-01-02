import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Sends someone without a session cookie straight to sign-in. Only a shortcut: those pages check the session themselves.
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/sign-in", process.env.BETTER_AUTH_URL || request.url));
}

export const config = { matcher: ["/dashboard", "/settings"] };
