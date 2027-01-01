import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { DeskDrawing } from "@/components/landing/DeskDrawing";
import { focusOnDark } from "@/components/landing/shared";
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
    <main className="relative isolate flex min-h-[65rem] flex-1 flex-col overflow-clip bg-navy text-white lg:min-h-[max(56.25rem,100svh)]">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-[26rem] overflow-clip sm:h-[34rem] lg:inset-0 lg:h-auto">
        <DeskDrawing className="h-full w-full origin-bottom scale-[1.2] object-cover object-bottom lg:scale-100 lg:object-[70%_50%]" />
        {/* The same ink fades as the landing hero: down from the top on phones, from the left on wide screens. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-navy)_0%,rgb(11_31_58/0)_22%)] lg:bg-[linear-gradient(90deg,var(--color-navy)_0%,var(--color-navy)_50%,rgb(11_31_58/0)_70%),linear-gradient(0deg,rgb(11_31_58/0.75)_0%,rgb(11_31_58/0)_24%)]"
        />
      </div>

      <header>
        <nav aria-label="Main" className="flex items-center justify-between px-4 pt-5 sm:px-8 sm:pt-6">
          <Link href="/" className={`rounded text-[17px] font-semibold tracking-tight sm:text-lg ${focusOnDark}`}>
            Job Search
          </Link>
          <Link href="/" className={`rounded py-2 text-[15px] underline-offset-[6px] hover:underline ${focusOnDark}`}>
            <span className="sm:hidden">Home</span>
            <span className="hidden sm:inline">Back to the home page</span>
          </Link>
        </nav>
      </header>

      <div className="flex flex-col px-4 pt-12 sm:px-8 lg:flex-1 lg:justify-center lg:pt-0 lg:pb-8">
        <h1 className="text-[2.875rem] leading-[1.1] font-medium tracking-[-0.032em] sm:text-7xl">Sign in to search.</h1>
        <p className="mt-3 max-w-[29.375rem] text-base leading-relaxed text-glacier sm:text-[17px] lg:mt-5">
          Use your Google account. Your matches go to its email every morning at 7:00.
        </p>
        <Suspense fallback={null}>
          <Arrival searchParams={searchParams} />
        </Suspense>
        <div className="mt-7 lg:mt-8">
          <GoogleButton className="h-14 w-full px-7 text-[17px] sm:w-auto" />
        </div>
        <ul className="mt-7 flex max-w-[29.375rem] flex-col gap-2.5 lg:mt-8">
          {FACTS.map((fact) => (
            <li key={fact.what} className="rounded-xl bg-navy-2 px-[18px] py-3.5 text-[15px] text-glacier">
              <strong className="block font-semibold text-white">{fact.what}</strong>
              {fact.more}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-steel">You can stop the daily email from any of them.</p>
      </div>
    </main>
  );
}
