import Link from "next/link";

const focusOnDark = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#results", label: "Results" },
  { href: "/#questions", label: "Questions" },
];

export function Footer() {
  return (
    <footer className="surface surface-navy mt-auto px-4 pt-20 pb-6 text-white sm:px-8 sm:pb-8 lg:pt-[8.75rem]">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <p className="text-[1.75rem] leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]">
          Your next role could be in
          <br className="hidden sm:block" /> tomorrow&rsquo;s 7:00 digest.
        </p>
        <Link
          href="/#search"
          className={`inline-flex min-h-[3.25rem] shrink-0 items-center justify-center rounded-full bg-lemon px-7 text-[17px] font-semibold text-navy transition-[background-color,transform] duration-200 hover:bg-lemon-dark active:scale-[0.97] ${focusOnDark}`}
        >
          Start a search
        </Link>
      </div>

      <div className="mt-14 flex flex-col gap-2 text-sm sm:text-[15px] lg:mt-[7.5rem] lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <p className="text-steel">Job Search, tech roles worldwide</p>
        <nav aria-label="Footer" className="flex gap-6">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`-my-2 rounded py-2 text-white underline-offset-4 hover:underline ${focusOnDark}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="text-steel lg:text-right">
          © 2026 ·{" "}
          <Link href="/privacy" className={`-my-2 rounded py-2 text-white underline-offset-4 hover:underline ${focusOnDark}`}>
            Privacy
          </Link>{" "}
          · Place names from{" "}
          <a
            href="https://www.geonames.org/"
            className={`rounded underline-offset-4 hover:text-white hover:underline ${focusOnDark}`}
          >
            GeoNames
          </a>{" "}
          (
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            className={`rounded underline-offset-4 hover:text-white hover:underline ${focusOnDark}`}
          >
            CC BY 4.0
          </a>
          )
        </p>
      </div>
    </footer>
  );
}
