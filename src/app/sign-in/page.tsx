import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { GoogleButton } from "@/components/GoogleButton";
import { AuthPage } from "@/components/auth/AuthPage";
import { EmailSignIn, type Mode } from "@/components/auth/EmailSignIn";
import { getAccount } from "@/lib/session";

export const metadata: Metadata = {
  title: "Sign in · Job Search",
  robots: { index: false },
};

type Params = { searchParams: PageProps<"/sign-in">["searchParams"] };

const DONE: Record<string, string> = {
  confirmed: "Your email is confirmed. Sign in to start.",
  password: "Your new password is saved. Sign in with it.",
};

/** Sends a signed-in person to the search form, and says what just happened, or that Google's sign-in didn't finish. */
async function Arrival({ searchParams }: Params) {
  const { error, done } = await searchParams;
  if (await getAccount()) redirect("/#search");
  const note = error ? "Google sign-in didn’t finish. Try again." : typeof done === "string" ? DONE[done] : undefined;
  if (!note) return null;
  return (
    <p role={error ? "alert" : "status"} className="mt-5 max-w-[29.375rem] font-medium text-lemon">
      {note}
    </p>
  );
}

const MODES: Record<string, Mode> = { email: "sign-in", create: "create", reset: "forgot" };

/** `use` opens one of the email forms; `to` is a results page to come back to. */
async function Forms({ searchParams }: Params) {
  const { use, to } = await searchParams;
  const mode = typeof use === "string" ? MODES[use] : undefined;
  const results = z.uuid().safeParse(to);
  const returnTo = results.success ? `/results/${results.data}` : undefined;
  return (
    <>
      <div className="mt-6">
        <GoogleButton returnTo={returnTo} className="h-14 w-full max-w-[29.375rem] px-7 text-[17px]" />
      </div>
      <EmailSignIn key={mode} start={mode} focus={mode !== undefined} returnTo={returnTo} />
    </>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthPage title="Sign in to search." intro="5 searches a day, free. Your matches go to your email every morning at 7:00.">
      <Suspense fallback={null}>
        <Arrival searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-[26rem]" />}>
        <Forms searchParams={searchParams} />
      </Suspense>
      <p className="mt-4 max-w-[29.375rem] text-sm leading-relaxed text-glacier-3">
        Google shares only your name, email and photo. You can stop the daily email whenever you like.
      </p>
    </AuthPage>
  );
}
