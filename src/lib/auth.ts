import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";

/**
 * Searches made before sign-in existed carry only an email. They become the account's when that email signs in.
 * When someone's Google address has changed, their searches follow, because the 07:00 run mails the search's address.
 */
async function claimSearches(userId: string) {
  await db().$executeRaw`
    UPDATE searches s SET user_id = u.id
    FROM users u
    WHERE u.id = ${userId}::uuid AND u.email_verified AND s.user_id IS NULL AND lower(s.email) = lower(u.email)`;
  await db().$executeRaw`
    UPDATE searches s SET email = u.email
    FROM users u
    WHERE u.id = ${userId}::uuid AND u.email_verified AND s.user_id = u.id AND lower(s.email) <> lower(u.email)`;
}

function createAuth() {
  return betterAuth({
    appName: "Job Search",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(db(), { provider: "postgresql" }),
    advanced: { database: { generateId: "uuid" } },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        prompt: "select_account",
        // The stored name and email follow the Google account.
        overrideUserInfoOnSignIn: true,
      },
    },
    account: { encryptOAuthTokens: true },
    databaseHooks: {
      session: {
        create: {
          // Every sign-in, not only the first. A failure here must not stop the person signing in.
          after: async (session) => {
            await claimSearches(session.userId).catch((error) => console.error("claim searches failed", error));
          },
        },
      },
    },
  });
}

const globalForAuth = globalThis as unknown as { auth?: ReturnType<typeof createAuth> };

/** Made on first use, like db(), so `next build` needs no secrets. */
export function auth() {
  return (globalForAuth.auth ??= createAuth());
}
