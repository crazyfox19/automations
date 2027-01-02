import { SAMPLES, focusOnLight, heading, lemonButton, wrap } from "./shared";

/** A sample application, which writes itself as it scrolls into view. */
export function SampleLetter() {
  const { title, company } = SAMPLES[1];
  return (
    <section aria-labelledby="letter-heading" className="bg-navy text-glacier">
      <div className={`${wrap} grid grid-cols-1 items-center gap-9 py-[8.75rem] wide:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] wide:gap-20`}>
        <div>
          <h2 id="letter-heading" className={`${heading} text-white`}>
            You ask. It writes.
          </h2>
          <p className="max-w-[24em] pt-6 text-xl">
            Your application opens in your own email, already written. You read it and press send.
          </p>
        </div>
        <div className="grid gap-[18px] rounded-[2.125rem] bg-white p-[clamp(1.5rem,3.4vw,2.875rem)] text-[1.1875rem] text-ink">
          <div className="text-steel-deep">
            <p className="text-base font-medium">Sample application</p>
            <p className="[overflow-wrap:anywhere]">To: careers@example.com</p>
          </div>
          <p className="scroll-type">Hello {company} team,</p>
          <p className="scroll-type">
            I’m applying for the {title} role. For five years I’ve built the dashboards finance teams use to close the
            month, mostly in SQL, dbt and Looker.
          </p>
          <p className="scroll-type">My CV is attached. I’d be glad to talk through it.</p>
          <a href="#search" className={`${lemonButton} mt-2.5 justify-self-start ${focusOnLight}`}>
            Apply by email
          </a>
        </div>
      </div>
    </section>
  );
}
