import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { LensMark } from "@/components/LensMark";
import { DailyEmails } from "./DailyEmails";

export const metadata: Metadata = {
  title: "Daily emails · Job Search",
  robots: { index: false },
};

async function Settings({ params }: { params: PageProps<"/stop/[searchId]">["params"] }) {
  const { searchId } = await params;
  return <DailyEmails searchId={searchId} />;
}

/** Opened from "Stop daily emails" at the bottom of a match email. Nothing changes until the button is pressed. */
export default function StopPage({ params }: PageProps<"/stop/[searchId]">) {
  return (
    <>
      <header className="bg-navy text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 rounded text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon"
          >
            <LensMark className="size-8" />
            Job Search
          </Link>
        </nav>
        <div className="mx-auto max-w-6xl px-5 pt-6 pb-12 sm:px-8 sm:pb-16">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Daily emails</h1>
          <p className="mt-3 max-w-xl text-lg text-glacier">
            Choose whether your newest search runs each morning at 7:00 Lagos time, for 30 days, and emails you new matches.
          </p>
        </div>
      </header>

      <main className="flex-1 bg-glacier">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
          <Suspense fallback={<p className="text-ink">Loading…</p>}>
            <Settings params={params} />
          </Suspense>
        </div>
      </main>

      <Footer column="mx-auto w-full max-w-6xl px-5 sm:px-8" />
    </>
  );
}
