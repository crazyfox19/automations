import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { confirmEmail, existingAccountEmail, resetEmail } from "./auth-emails";
import { db } from "./db";
import { sendMail } from "./mail";
import { MAX_PASSWORD, MIN_PASSWORD, signUpSchema } from "./validation";

/**
 * Searches made before sign-in existed carry only an email. They become the account's when that email signs in,
 * and only once the email is verified: Google did it, or the person pressed the link we sent there.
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

/**
 * A sign-up that was never confirmed makes room for a new one with the same email. Its link stops working with it, so
 * a link only ever confirms the password of the sign-up that sent it, never one a stranger typed in before.
 */
async function dropUnconfirmed(email: string) {
  await db().user.deleteMany({
    where: {
      email,
      emailVerified: false,
      accounts: { some: {}, every: { providerId: "credential" } },
      searches: { none: {} },
    },
  });
}

const site = (path: string) => new URL(path, process.env.BETTER_AUTH_URL).href;

/** The link in an email: Better Auth checks the token, then /api/email-link shows the right page. */
const emailLink = (path: string, kind: "confirm" | "reset") => {
  const url = new URL(site(path));
  url.searchParams.set("callbackURL", site(`/api/email-link?for=${kind}`));
  return url.href;
};

function createAuth() {
  return betterAuth({
    appName: "Job Search",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(db(), { provider: "postgresql" }),
    advanced: { database: { generateId: "uuid" } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) =>
        sendMail(resetEmail(user.email, emailLink(`/api/auth/reset-password/${token}`, "reset"))),
      // The link came to their inbox, so the email is theirs.
      onPasswordReset: async ({ user }) => {
        await db().user.update({ where: { id: user.id }, data: { emailVerified: true } });
      },
      // The form says the same either way; only the email's owner learns that there is an account.
      onExistingUserSignUp: async ({ user }) => sendMail(existingAccountEmail(user.email, site("/sign-in?use=email"))),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 24 * 60 * 60,
      sendVerificationEmail: async ({ user, token }) =>
        sendMail(confirmEmail(user.email, emailLink(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, "confirm"))),
    },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        prompt: "select_account",
        // The stored name and email follow the Google account.
        overrideUserInfoOnSignIn: true,
      },
    },
    user: {
      // A Google account can have an address Google never checked. Those can't sign in, or be linked.
      validateUserInfo: ({ user, source }) =>
        source.method === "oauth" && !user.emailVerified ? { error: "email_not_verified" } : undefined,
    },
    account: {
      encryptOAuthTokens: true,
      accountLinking: {
        trustedProviders: ["google"],
        // Google proves the email, so an unconfirmed sign-up doesn't lock its real owner out. The hook below removes
        // that sign-up's password before the two are linked.
        requireLocalEmailVerified: false,
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") return;
        const form = signUpSchema.safeParse(ctx.body);
        if (!form.success) throw new APIError("BAD_REQUEST", { message: form.error.issues[0]?.message ?? "Check the form and try again." });
        await dropUnconfirmed(form.data.email);
        return { context: { body: form.data } };
      }),
    },
    databaseHooks: {
      account: {
        create: {
          before: async (account) => {
            if (account.providerId !== "google") return;
            await db().account.deleteMany({
              where: { userId: account.userId, providerId: "credential", user: { emailVerified: false } },
            });
          },
        },
      },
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
