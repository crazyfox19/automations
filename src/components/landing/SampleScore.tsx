import { SAMPLES, heading, wrap } from "./shared";

const REASONS = ["Fits your level: senior", "Matches where you want to work", "Company site: lumenfinance.example", "Not a duplicate"];

function Tick() {
  return (
    <svg aria-hidden viewBox="0 0 26 26" className="size-[26px] shrink-0">
      <circle cx="13" cy="13" r="13" fill="#F5E663" />
      <path d="M7.5 13.5l3.7 3.7 7.3-8" fill="none" stroke="#0B1F3A" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One sample job's score, and why it got it. */
export function SampleScore() {
  const { score, title, company } = SAMPLES[0];
  return (
    <section id="results" aria-labelledby="results-heading" className="bg-glacier">
      <div className={`${wrap} grid grid-cols-1 items-center gap-9 py-[8.125rem] wide:grid-cols-2 wide:gap-20`}>
        <div className="relative aspect-square w-full max-w-[520px]">
          <svg aria-hidden viewBox="0 0 520 520" className="w-full">
            <circle cx="260" cy="260" r="220" fill="#FFFFFF" stroke="#B3CCE1" strokeWidth="46" />
            <circle
              className="scroll-arc"
              cx="260"
              cy="260"
              r="220"
              fill="none"
              stroke="#0B1F3A"
              strokeWidth="46"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - score}
              transform="rotate(-90 260 260)"
            />
          </svg>
          <p className="absolute inset-0 grid place-content-center text-center">
            <span className="text-[clamp(6.875rem,14vw,12.5rem)] leading-[0.85] font-semibold tracking-[-0.045em] text-navy">
              {score}
            </span>
            <span className="pt-3.5 text-[1.1875rem]">out of 100</span>
          </p>
        </div>
        <div className="scroll-up">
          <h2 id="results-heading" className={`${heading} text-navy`}>
            A score you can read
          </h2>
          <p className="max-w-[27em] pt-6 text-xl">
            Five years of TypeScript and Node.js API work match the role. Every score tells you why.
          </p>
          <ul className="grid gap-4 pt-[30px] text-[1.1875rem] font-medium text-navy">
            {REASONS.map((reason) => (
              <li key={reason} className="flex items-center gap-3.5">
                <Tick />
                {reason}
              </li>
            ))}
          </ul>
          <p className="pt-6 text-base text-steel-deep">
            Sample match: {title} at {company}.
          </p>
        </div>
      </div>
    </section>
  );
}
