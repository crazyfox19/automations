import { CheckIcon } from "@/components/CheckIcon";
import { Reveal } from "@/components/Reveal";

const STEPS = [
  { clause: "First, eight job boards are searched.", status: "New", field: "surface surface-plain bg-glacier-2" },
  { clause: "Then it\u2019s matched to your level.", status: "Checked", field: "surface surface-plain bg-glacier-3" },
  { clause: "Then it\u2019s scored against your CV.", status: "Scored", field: "surface surface-plain bg-glacier-4" },
  { clause: "Last, you ask and the application is written.", status: "Drafted", field: "surface surface-navy text-white" },
] as const;

const CHECKS = ["Fits your level: senior", "Matches where you want to work", "Company site: lumenfinance.com", "Not a duplicate"];

/** The same sample job at each stage of the workflow. Its data-ui root marks it as an interface fragment. */
function JobCard({ step }: { step: number }) {
  return (
    <div data-ui className="flex w-full max-w-[17.5rem] flex-col gap-3 rounded-xl bg-white p-4 text-ink xl:w-[16.25rem] xl:p-[18px]">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-steel-deep">via JSearch</span>
        <span
          className={`rounded-full px-2 py-[3px] text-[13px] font-semibold text-navy ${step === 3 ? "bg-lemon" : "bg-glacier"}`}
        >
          {STEPS[step].status}
        </span>
      </div>
      <div>
        <p className="text-[15px] font-semibold">Senior Software Engineer</p>
        <p className="text-[13px] text-steel-deep">Lumen Finance · posted 3 days ago</p>
      </div>
      {step >= 1 && (
        <ul className="flex flex-col gap-1.5 pt-2.5 text-[13px]">
          {CHECKS.map((c) => (
            <li key={c} className="flex items-center gap-2">
              <CheckIcon />
              {c}
            </li>
          ))}
        </ul>
      )}
      {step >= 2 && (
        <div className="flex gap-2.5 rounded-[10px] bg-mist p-3">
          <span className="flex h-[1.875rem] w-10 shrink-0 items-center justify-center rounded-lg bg-lemon text-[15px] font-bold text-navy tabular-nums">
            88
          </span>
          <p className="text-[13px] leading-[1.4]">Five years of TypeScript and Node.js API work match the role.</p>
        </div>
      )}
      {step >= 3 && (
        <div className="flex flex-col gap-2.5 pt-1">
          <p className="text-[13px] text-steel-deep">To: jobs@lumenfinance.com · opens in your Gmail</p>
          <div className="flex gap-2">
            <span className="flex-1 rounded-full bg-lemon px-3.5 py-2 text-center text-[13px] font-semibold text-navy">
              Apply by email
            </span>
            <span className="rounded-full bg-glacier px-3.5 py-2 text-[13px] font-semibold text-navy">View job</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-heading" className="scroll-mt-4">
      <Reveal className="grid md:grid-cols-2 xl:h-[47.5rem] xl:grid-cols-4">
        {STEPS.map((step, i) => (
          <div
            key={step.status}
            className={`${step.field} flex flex-col gap-6 px-5 pt-10 pb-12 xl:relative xl:gap-0 xl:px-7 xl:pt-10 xl:pb-0`}
          >
            {i === 0 && (
              <h2
                id="how-heading"
                data-reveal
                className="text-2xl font-bold tracking-[-0.02em] text-ink xl:absolute xl:top-10 xl:left-7 xl:text-[2rem]"
              >
                How a match is made
              </h2>
            )}
            <p
              data-reveal
              className={`text-2xl leading-[1.2] font-medium tracking-[-0.015em] xl:absolute xl:bottom-12 xl:left-7 xl:w-[18.75rem] xl:text-[1.625rem] ${i === 3 ? "text-white" : "text-ink"}`}
            >
              {step.clause}
            </p>
            <div data-reveal className="xl:absolute xl:top-[10.5rem] xl:left-[3.125rem]">
              <JobCard step={i} />
            </div>
          </div>
        ))}
      </Reveal>
    </section>
  );
}
