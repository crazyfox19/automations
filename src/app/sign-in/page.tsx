import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { LensMark } from "@/components/LensMark";
import { Lens } from "@/components/landing/Lens";
import { focusOnDark, wrap } from "@/components/landing/shared";
import { getAccount } from "@/lib/session";

export const metadata: Metadata = {
  title: "Sign in · Job Search",
  robots: { index: false },
};

const FACTS = [
  { what: "5 searches a day", more: "and your 7:00 email every morning." },
  { what: "No password to make", more: "Google shares only your name, email and photo." },
];

/** Sends a signed-in person to the search form, and says so when Google's sign-in didn't finish. */
async function Arrival({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { error } = await searchParams;
  if (await getAccount()) redirect("/#search");
  if (!error) return null;
  return (
    <p role="alert" className="mt-5 max-w-[29.375rem] font-medium text-lemon">
      Google sign-in didn’t finish. Try again.
    </p>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="lens-hero is-page text-white">
      <div className={`lens-front flex flex-1 flex-col ${wrap}`}>
        <header>
          <nav aria-label="Main" className="flex h-[92px] items-center justify-between gap-3">
            <Link
              href="/"
              className={`flex items-center gap-2 rounded text-xl font-semibold tracking-[-0.045em] whitespace-nowrap sm:gap-[11px] sm:text-[1.4375rem] ${focusOnDark}`}
            >
              <LensMark className="size-9 sm:size-[42px]" />
              Job Search
            </Link>
            {/* On the navy side up to `wide`, on the pale side from there. */}
            <Link
              href="/"
              className={`rounded py-2.5 font-medium underline-offset-4 hover:underline wide:text-navy wide:focus-visible:outline-navy ${focusOnDark}`}
            >
              <span className="sm:hidden">Home</span>
              <span className="hidden sm:inline">Back to the home page</span>
            </Link>
          </nav>
        </header>

        <div className="lens-copy flex flex-1 flex-col justify-center">
          <h1 className="text-[clamp(3.375rem,7vw,6.375rem)] leading-[0.9] font-semibold tracking-[-0.06em] text-balance">
            Sign in to search.
          </h1>
          <p className="mt-6 max-w-[29.375rem] text-lg leading-[1.55] text-glacier">
            Use your Google account. Your matches go to its email every morning at 7:00.
          </p>
          <Suspense fallback={null}>
            <Arrival searchParams={searchParams} />
          </Suspense>
          <div className="mt-7">
            <GoogleButton className="h-14 w-full px-7 text-[17px] sm:w-auto" />
          </div>
          <ul className="mt-7 flex max-w-[29.375rem] flex-col gap-2.5">
            {FACTS.map((fact) => (
              <li key={fact.what} className="rounded-xl bg-navy-2 px-[18px] py-3.5 text-[15px] text-glacier">
                <strong className="block font-semibold text-white">{fact.what}</strong>
                {fact.more}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-glacier-3">You can stop the daily email from any of them.</p>
        </div>
      </div>
      <div aria-hidden className="lens-panel" />
      <Lens still />
    </main>
  );
}
