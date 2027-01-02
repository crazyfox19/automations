import { Suspense } from "react";
import { AccountDeleted } from "@/components/AccountDeleted";
import { Footer } from "@/components/Footer";
import { Faq } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { SearchSection } from "@/components/landing/SearchSection";
import { Showcase } from "@/components/landing/Showcase";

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
      <main>
        <Hero />
        <SearchSection searchParams={searchParams} />
        <HowItWorks />
        <Showcase />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
