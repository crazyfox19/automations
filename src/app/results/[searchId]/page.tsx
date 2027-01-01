import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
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
      <PageHeader
        title="Your matches"
        intro="Jobs for the titles you chose first, then other titles that fit your CV. Press Apply to see a job and write your application."
      />

      <main className="flex-1 bg-glacier">
        <div className="mx-auto max-w-[90rem] px-4 py-8 sm:px-8 sm:py-12">
          <Suspense fallback={<p className="text-ink">Loading your matches…</p>}>
            <Board params={params} />
          </Suspense>
        </div>
      </main>

      <Footer />
    </>
  );
}
