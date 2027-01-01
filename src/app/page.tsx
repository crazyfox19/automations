import { Footer } from "@/components/Footer";
import { Faq } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { SearchSection } from "@/components/landing/SearchSection";
import { Showcase } from "@/components/landing/Showcase";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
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
