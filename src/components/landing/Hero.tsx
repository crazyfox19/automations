import { getImageProps } from "next/image";
import Link from "next/link";
import { MobileMenu } from "./MobileMenu";
import { BOARDS, focusOnDark } from "./shared";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#results", label: "Results" },
  { href: "#questions", label: "Questions" },
];

const ALT =
  "Pencil drawing: a person at a desk at dawn with a laptop, coffee and a printed CV, looking out over a skyline of London, Toronto and Dubai.";

/** One drawing for wide screens (scene on the right) and one for phones (scene below the copy). */
function HeroDrawing() {
  const common = { alt: ALT, sizes: "100vw", quality: 75 };
  const {
    props: { srcSet: wide },
  } = getImageProps({ ...common, src: "/images/hero-desk-dawn.png", width: 1312, height: 816 });
  const {
    props: { srcSet: tall, ...rest },
  } = getImageProps({ ...common, src: "/images/hero-desk-dawn-mobile.png", width: 720, height: 1456 });

  return (
    <picture>
      <source media="(min-width: 1024px)" srcSet={wide} />
      <img
        {...rest}
        srcSet={tall}
        alt={ALT}
        loading="eager"
        fetchPriority="high"
        className="drawing-settle absolute inset-0 h-full w-full object-cover object-bottom lg:object-[70%_50%]"
      />
    </picture>
  );
}

export function Hero() {
  return (
    <div className="relative isolate flex min-h-[57.5rem] flex-col overflow-clip bg-navy text-white lg:min-h-[56.25rem]">
      <div className="absolute inset-0 -z-10">
        <HeroDrawing />
        {/* Ink fades that keep type readable: down from the top on phones, from the left on wide screens. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-navy)_0%,var(--color-navy)_50%,rgb(11_31_58/0)_64%)] lg:bg-[linear-gradient(90deg,var(--color-navy)_0%,var(--color-navy)_50%,rgb(11_31_58/0)_70%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 hidden bg-[linear-gradient(0deg,rgb(11_31_58/0.75)_0%,rgb(11_31_58/0)_24%),linear-gradient(180deg,rgb(11_31_58/0.55)_0%,rgb(11_31_58/0)_14%)] lg:block"
        />
      </div>

      <header>
        <nav aria-label="Main" className="flex items-center justify-between px-4 pt-5 sm:px-8 sm:pt-6">
          <Link href="/" className={`rounded text-[17px] font-semibold tracking-tight sm:text-lg ${focusOnDark}`}>
            Job Search
          </Link>
          <div className="hidden items-center gap-8 lg:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`rounded py-2 text-[15px] text-white underline-offset-[6px] decoration-lemon decoration-2 transition-colors hover:underline ${focusOnDark}`}
              >
                {item.label}
              </a>
            ))}
            <a
              href="#search"
              className={`rounded-full bg-lemon px-[18px] py-2.5 text-[15px] font-semibold text-navy transition-[background-color,transform] duration-200 hover:bg-lemon-dark active:scale-[0.97] ${focusOnDark}`}
            >
              Start a search
            </a>
          </div>
          <div className="flex items-center gap-4 lg:hidden">
            <MobileMenu items={NAV} />
            <a
              href="#search"
              className={`rounded-full bg-lemon px-3.5 py-2 text-[15px] font-semibold text-navy transition-[background-color,transform] duration-200 hover:bg-lemon-dark active:scale-[0.97] ${focusOnDark}`}
            >
              Start
            </a>
          </div>
        </nav>
      </header>

      <div className="flex flex-1 flex-col px-4 pt-14 sm:px-8 lg:justify-center lg:pt-0 lg:pb-16">
        <div className="max-w-[38.75rem]">
          <h1 className="text-[3.125rem] leading-none font-medium tracking-[-0.032em] sm:text-7xl lg:text-[5.25rem]">
            <span className="rise-in block">Your next job</span>
            <span className="rise-in block [--rise-delay:90ms]">
              finds <span className="text-lemon">you.</span>
            </span>
          </h1>
          <p className="rise-in mt-6 max-w-[29.5rem] text-base leading-relaxed text-glacier [--rise-delay:200ms] sm:text-[17px] lg:mt-7">
            Upload your CV and pick your tech roles. Every morning at 7:00 we send matching jobs
            from anywhere in the world, scored out of 100, with the application already drafted.
          </p>
          <div className="rise-in mt-6 flex flex-col gap-5 [--rise-delay:300ms] sm:flex-row sm:items-center sm:gap-6 lg:mt-7">
            <a
              href="#search"
              className={`inline-flex min-h-[3.25rem] items-center justify-center rounded-full bg-lemon px-6 text-[17px] font-semibold text-navy transition-[background-color,transform] duration-200 hover:bg-lemon-dark active:scale-[0.97] ${focusOnDark}`}
            >
              Start a search
            </a>
            <a
              href="#results"
              className={`hidden rounded text-[15px] text-white underline decoration-white/40 underline-offset-[6px] transition-colors hover:decoration-lemon sm:inline ${focusOnDark}`}
            >
              See a sample digest
            </a>
          </div>
          <p className="rise-in mt-6 text-sm leading-relaxed text-glacier [--rise-delay:380ms] lg:hidden">
            Next digest 07:00, Lagos time. Searches {BOARDS.slice(0, -1).join(", ")} and {BOARDS.at(-1)}.
          </p>
        </div>
      </div>

      <div className="absolute right-8 bottom-8 hidden max-w-[23.75rem] text-right lg:block">
        <p className="text-[15px] font-medium">Next digest 07:00, Lagos time</p>
        <p className="mt-1.5 text-sm leading-relaxed text-glacier">{BOARDS.join(" · ")}</p>
      </div>
    </div>
  );
}
