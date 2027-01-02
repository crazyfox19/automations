import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { HeaderAccount, HeaderAccountLoading } from "@/components/HeaderAccount";
import { LensMark } from "@/components/LensMark";
import { focusOnDark } from "@/components/landing/shared";

/** The navy band at the top of the dashboard and results pages: logo, New search, account, then the title. */
export function PageHeader({ title, intro }: { title: string; intro: ReactNode }) {
  return (
    <header className="bg-navy text-white">
      <nav aria-label="Main" className="relative mx-auto flex max-w-[90rem] items-center justify-between px-4 pt-3.5 sm:px-8 sm:pt-5">
        <Link href="/" className={`flex items-center gap-2 rounded text-[17px] font-semibold tracking-tight sm:text-lg ${focusOnDark}`}>
          <LensMark className="size-8" />
          Job Search
        </Link>
        <div className="flex items-center gap-4">
          <Link
            href="/#search"
            className={`hidden rounded-full bg-lemon px-[18px] py-2.5 text-[15px] leading-5 font-semibold text-navy transition-colors hover:bg-lemon-dark sm:inline-flex ${focusOnDark}`}
          >
            New search
          </Link>
          <Suspense fallback={<HeaderAccountLoading />}>
            <HeaderAccount />
          </Suspense>
        </div>
      </nav>
      <div className="mx-auto max-w-[90rem] px-4 pt-8 pb-10 sm:px-8 sm:pt-14 sm:pb-16">
        <h1 className="text-[2rem] leading-tight font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-glacier sm:mt-4 sm:text-lg">{intro}</p>
      </div>
    </header>
  );
}
