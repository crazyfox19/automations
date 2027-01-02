import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "./auth";

/** The signed-in person, as much as pages and routes need. */
export type Account = { id: string; name: string; email: string; emailVerified: boolean; image: string | null; sessionId: string };

/** The signed-in person, or null. Reads the request, so pages call it behind <Suspense>. */
export const getAccount = cache(async (): Promise<Account | null> => {
  const requestHeaders = await headers();
  const session = await auth().api.getSession({
    headers: requestHeaders,
    // Pages can't set cookies, so they must not renew the session either: AccountMenu does, through the auth route.
    query: { disableRefresh: true },
  });
  return (
    session && {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
      image: session.user.image ?? null,
      sessionId: session.session.id,
    }
  );
});

export const signInFirst = () => Response.json({ error: "Sign in to search." }, { status: 401 });
