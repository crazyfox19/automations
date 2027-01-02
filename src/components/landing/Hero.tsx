import Link from "next/link";
import { Suspense } from "react";
import { HeaderAccount, HeaderAccountLoading } from "@/components/HeaderAccount";
import { LensMark } from "@/components/LensMark";
import { Lens } from "./Lens";
import { SearchBar } from "./SearchBar";
import { focusOnDark, focusOnLight, smallLemonButton, wrap } from "./shared";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#results", label: "Results" },
  { href: "#questions", label: "Questions" },
];

function StartLink() {
  return (
    <a
      href="#search"
      className={`${smallLemonButton} ${focusOnDark} wide:focus-visible:outline-navy`}
    >
      Start<span className="hidden min-[24.375rem]:inline">&nbsp;a search</span>
    </a>
  );
}

export function Hero() {
  return (
    <div className="lens-hero">
      <div className={`lens-front ${wrap}`}>
        <header>
          <nav aria-label="Main" className="flex h-[92px] items-center gap-3 sm:gap-5 wide:gap-[34px]">
            <Link
              href="/"
              className={`mr-auto flex items-center gap-2 rounded text-xl font-semibold tracking-[-0.045em] whitespace-nowrap text-white sm:gap-[11px] sm:text-[1.4375rem] ${focusOnDark}`}
            >
              <LensMark className="size-9 sm:size-[42px]" />
              Job Search
            </Link>
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`hidden rounded font-medium text-navy underline-offset-4 hover:underline wide:inline ${focusOnLight}`}
              >
                {item.label}
              </a>
            ))}
            <Suspense fallback={<HeaderAccountLoading />}>
              <HeaderAccount onPale signedOutExtra={<StartLink />} />
            </Suspense>
          </nav>
        </header>
        <div className="lens-copy flex flex-col gap-6">
          <h1 className="lens-rise text-[clamp(3.375rem,7vw,6.375rem)] leading-[0.9] font-semibold tracking-[-0.06em] text-balance text-white">
            Your next job finds you.
          </h1>
          <p className="lens-rise max-w-[27em] text-xl leading-[1.55] text-glacier [--rise-delay:.12s]">
            Every morning at 7:00 we look through eight job boards, score each tech job out of 100, and send you the
            ones that fit you.
          </p>
          <SearchBar className="lens-rise mt-1.5 [--rise-delay:.24s]" />
          <p className="lens-rise text-base leading-[1.55] text-glacier-2 [--rise-delay:.32s]">
            Add your CV for a better match, or search without one.
          </p>
        </div>
      </div>
      <div aria-hidden className="lens-panel" />
      <Lens />
    </div>
  );
}
