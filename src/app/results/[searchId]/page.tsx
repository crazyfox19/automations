import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { HeaderAccount, HeaderAccountLoading } from "@/components/HeaderAccount";
import { ResultsBoard } from "./ResultsBoard";

export const metadata: Metadata = {
  title: "Your matches · Job Search",
  robots: { index: false },
};

async function Board({ params }: { params: PageProps<"/results/[searchId]">["params"] }) {
  const { searchId } = await params;
  return <ResultsBoard searchId={searchId} />;
}

export default function ResultsPage({ params }: PageProps<"/results/[searchId]">) {
  return (
    <>
      <header className="bg-navy text-white">
        <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link
            href="/"
            className="rounded text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon"
          >
            Job Search
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/#search"
              className="rounded-full bg-lemon px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-lemon-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              New search
            </Link>
            <Suspense fallback={<HeaderAccountLoading />}>
              <HeaderAccount />
            </Suspense>
          </div>
        </nav>
        <div className="mx-auto max-w-6xl px-5 pt-6 pb-12 sm:px-8 sm:pb-16">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Your matches</h1>
          <p className="mt-3 max-w-xl text-lg text-glacier">
            Jobs for the titles you chose first, then other titles that fit your CV. Each one links to the full listing.
          </p>
        </div>
      </header>

      <main className="flex-1 bg-glacier">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
          <Suspense fallback={<p className="text-ink">Loading your matches…</p>}>
            <Board params={params} />
          </Suspense>
        </div>
      </main>

      <Footer />
    </>
  );
}
