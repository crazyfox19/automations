import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { db } from "@/lib/db";
import { ResultsBoard } from "./ResultsBoard";

export const metadata: Metadata = {
  title: "Your matches · Job Search",
  robots: { index: false },
};

const INTRO =
  "Jobs for the titles you chose first, then other titles that fit your CV. Press Apply to see a job and write your application.";

async function Intro({ params }: { params: PageProps<"/results/[searchId]">["params"] }) {
  const id = z.uuid().safeParse((await params).searchId);
  // If this read fails, the page still works: the board says what is wrong.
  const search = id.success
    ? await db().search.findUnique({ where: { id: id.data }, select: { cvKey: true } }).catch(() => null)
    : null;
  return search && !search.cvKey ? "Jobs for the titles and places you chose. Press Apply to see a job." : INTRO;
}

async function Board({ params }: { params: PageProps<"/results/[searchId]">["params"] }) {
  const { searchId } = await params;
  return <ResultsBoard searchId={searchId} />;
}

export default function ResultsPage({ params }: PageProps<"/results/[searchId]">) {
  return (
    <>
      <PageHeader
        title="Your matches"
        intro={
          <Suspense fallback={<span className="invisible">{INTRO}</span>}>
            <Intro params={params} />
          </Suspense>
        }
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
