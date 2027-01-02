import Link from "next/link";
import type { ReactNode } from "react";
import { LensMark } from "@/components/LensMark";
import { Lens } from "@/components/landing/Lens";
import { focusOnDark, wrap } from "@/components/landing/shared";

/** The sign-in pages: the magnifying glass on one side, a heading and a form on the navy side. */
export function AuthPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main className="lens-hero is-page text-white">
      <div className={`lens-front flex flex-1 flex-col ${wrap}`}>
        <header>
          <nav aria-label="Main" className="flex h-[92px] items-center justify-between gap-3">
            <Link
              href="/"
              className={`flex items-center gap-2 rounded text-xl font-semibold tracking-[-0.045em] whitespace-nowrap sm:gap-[11px] sm:text-[1.4375rem] ${focusOnDark}`}
            >
              <LensMark className="size-9 sm:size-[42px]" />
              Job Search
            </Link>
            {/* On the navy side up to `wide`, on the pale side from there. */}
            <Link
              href="/"
              className={`rounded py-2.5 font-medium underline-offset-4 hover:underline wide:text-navy wide:focus-visible:outline-navy ${focusOnDark}`}
            >
              <span className="sm:hidden">Home</span>
              <span className="hidden sm:inline">Back to the home page</span>
            </Link>
          </nav>
        </header>

        <div className="lens-copy flex flex-1 flex-col justify-center">
          <h1 className="text-[clamp(3rem,4.9vw,4.625rem)] leading-[0.92] font-semibold tracking-[-0.06em] text-balance">{title}</h1>
          {intro && <p className="mt-5 max-w-[29.375rem] text-lg leading-[1.55] text-glacier">{intro}</p>}
          {children}
        </div>
      </div>
      <div aria-hidden className="lens-panel" />
      <Lens still />
    </main>
  );
}
