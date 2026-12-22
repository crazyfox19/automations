import { Footer } from "@/components/Footer";
import { SearchForm } from "@/components/SearchForm";

const steps = [
  {
    title: "Your CV, read properly",
    body: "We pull the text from your PDF or DOCX and score every job against your real experience, not keywords.",
  },
  {
    title: "Only live, remote roles",
    body: "Listings from Remotive, RemoteOK, Arbeitnow, We Work Remotely, Jobberman and JSearch. Dead links, stale posts and office jobs are dropped.",
  },
  {
    title: "Applications you approve",
    body: "Strong matches get a tailored email draft. Nothing is sent until you say yes.",
  },
];

export default function Home() {
  return (
    <>
      <header className="bg-navy text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <span className="text-lg font-semibold tracking-tight">Job Search</span>
          <a
            href="#search"
            className="rounded-full px-3 py-2 text-sm font-medium text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lemon"
          >
            Start a search
          </a>
        </nav>

        <div className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:px-8 sm:pt-16 sm:pb-28">
          <h1 className="max-w-4xl text-[2.75rem] leading-[1.02] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
            Remote jobs that <span className="text-lemon">fit</span> your CV
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-glacier sm:text-xl">
            Front-end and storytelling design roles in Nigeria and worldwide, scored 0 to 100
            against your experience.
          </p>
          <a
            href="#search"
            className="mt-10 inline-flex min-h-12 items-center rounded-full bg-lemon px-8 text-lg font-semibold text-navy transition-colors hover:bg-lemon-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Find my matches
          </a>
        </div>
      </header>

      <main className="bg-glacier">
        <section aria-labelledby="how" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 id="how" className="max-w-2xl text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Less scrolling, better matches
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title} className="rounded-2xl border border-steel bg-white p-6 shadow-soft">
                <h3 className="text-lg font-semibold text-navy">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-ink">{step.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="search"
          aria-labelledby="search-heading"
          className="mx-auto grid max-w-6xl scroll-mt-6 gap-8 px-5 pb-20 sm:px-8 sm:pb-28 lg:grid-cols-[1fr_1.6fr] lg:gap-12"
        >
          <div>
            <h2 id="search-heading" className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
              Start your search
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-ink">
              Results appear on your results page as they are found, usually within a few minutes.
              We also email you a digest of the best matches.
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-steel-deep">
              PDF or DOCX, up to 5 MB. Your CV is stored privately and shared only with the
              matching workflow.
            </p>
          </div>
          <SearchForm />
        </section>
      </main>

      <Footer />
    </>
  );
}
