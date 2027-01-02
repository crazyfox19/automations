import Link from "next/link";
import { LensMark } from "@/components/LensMark";
import { focusOnLight, heading, navyButton } from "@/components/landing/shared";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#results", label: "Results" },
  { href: "/#questions", label: "Questions" },
  { href: "/privacy", label: "Privacy" },
];

const link = `-my-2 rounded py-2 underline-offset-4 hover:underline ${focusOnLight}`;

/** `column`: the page's own column, so the footer lines up with it. The default is the one under PageHeader. */
export function Footer({ column = "mx-auto w-full max-w-[90rem] px-4 sm:px-8" }: { column?: string }) {
  return (
    <footer className="relative isolate mt-auto overflow-hidden bg-lemon text-[1.0625rem] leading-[1.55] text-navy">
      <LensMark
        glass="#FFF6A8"
        className="absolute right-[-14px] bottom-[13.5rem] -z-10 size-[170px] sm:bottom-[6.5rem] wide:top-[-56px] wide:right-[-30px] wide:bottom-auto wide:size-[520px]"
      />
      <div className={`${column} pt-[8.125rem] pb-10`}>
        <p className={`${heading} max-w-[8em]`}>Let tomorrow’s jobs find you.</p>
        <Link href="/#search" className={`${navyButton} mt-9 mb-[8.125rem] ${focusOnLight}`}>
          Start a search
        </Link>
        <div className="flex flex-wrap items-center gap-x-[30px] gap-y-2.5 font-medium">
          <p className="mr-auto flex items-center gap-2.5 font-semibold">
            <LensMark className="size-8" />
            Job Search, tech roles worldwide
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-[30px] gap-y-2.5">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={link}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="mt-4 text-[0.9375rem]">
          © 2026 · Place names from{" "}
          <a href="https://www.geonames.org/" className={`rounded underline underline-offset-4 ${focusOnLight}`}>
            GeoNames
          </a>{" "}
          (
          <a href="https://creativecommons.org/licenses/by/4.0/" className={`rounded underline underline-offset-4 ${focusOnLight}`}>
            CC BY 4.0
          </a>
          )
        </p>
      </div>
    </footer>
  );
}
