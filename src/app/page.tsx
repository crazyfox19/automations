import { Suspense } from "react";
import { AccountDeleted } from "@/components/AccountDeleted";
import { Footer } from "@/components/Footer";
import { Faq } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { SampleLetter } from "@/components/landing/SampleLetter";
import { SampleScore } from "@/components/landing/SampleScore";
import { SearchSection } from "@/components/landing/SearchSection";
import { wrap } from "@/components/landing/shared";

/** Where "Delete my account" ends. */
async function Notice({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  return (await searchParams).account === "deleted" ? <AccountDeleted /> : null;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Suspense fallback={null}>
        <Notice searchParams={searchParams} />
      </Suspense>
      <main className="overflow-x-clip bg-frost text-[1.0625rem] leading-[1.55] text-ink">
        <Hero />
        <SearchSection searchParams={searchParams} />
        <HowItWorks />
        <SampleScore />
        <SampleLetter />
        <Faq />
      </main>
      <Footer column={wrap} />
    </>
  );
}
