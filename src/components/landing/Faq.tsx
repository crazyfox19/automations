import { Reveal } from "@/components/Reveal";

const QUESTIONS = [
  {
    q: "Which job boards does it search?",
    a: "Himalayas, We Work Remotely, RemoteOK, Arbeitnow, Remotive, Jobicy, Working Nomads and JSearch. JSearch brings in roles listed on LinkedIn, Indeed and company career pages, so nothing is scraped directly.",
  },
  {
    q: "How is a job scored?",
    a: "An AI model reads your CV and each listing, then scores the fit out of 100 on skills, seniority and field. 85 or more is a strong fit, 70 to 84 a reasonable one and 50 to 69 a partial one; lower scores are not shown. Jobs two or more levels from your CV, such as senior roles for a graduate, are left out before scoring. Every score comes with a one-line reason. Without a CV, jobs are scored on your job titles and places only.",
  },
  {
    q: "Do I need a CV?",
    a: "No. Without one, we match on your job titles and places. Add one for closer matches and to have applications written.",
  },
  {
    q: "Will it apply to jobs without asking me?",
    a: "No. It never sends anything to an employer. Press Apply on a job, then Write my application, and open the email in your Gmail. You attach your CV and press Send.",
  },
  {
    q: "Where is my CV kept, and who can see it?",
    a: "In a private storage bucket that only the job search can read. It is used to match and score jobs and, when you ask, to write your applications or check your CV, and is never sent to an employer.",
  },
  {
    q: "How often does it search?",
    a: "Once as soon as you press Search, then every morning at 7:00 Lagos time for 30 days. Search again to restart the 30 days. Each run looks at roles posted in the last 30 days. To stop the morning runs, turn off Daily matches in Settings, or use the link at the bottom of any match email.",
  },
  {
    q: "Which roles and countries does it cover?",
    a: "Choose up to 8 of 101 job titles, from software and data to AI training, support, marketing and writing. Leave the place at anywhere in the world to see remote roles open to you and on-site roles in the country on your CV, or add the countries and cities you want. Without a CV, add at least one place.",
  },
  {
    q: "Can I change my roles or send a new CV?",
    a: "Yes. Run a new search with the new CV or job titles. The morning digest follows your newest search.",
  },
  {
    q: "Who can use it?",
    a: "It is a small private tool, run for its owner and a few people they invite.",
  },
];

export function Faq() {
  return (
    <section id="questions" aria-labelledby="faq-heading" className="surface surface-light scroll-mt-4 px-4 py-24 sm:px-8 lg:py-40">
      <Reveal className="mx-auto flex max-w-[86rem] flex-col gap-5 lg:flex-row lg:gap-8">
        <div className="flex flex-col gap-4 lg:w-[27.5rem] lg:shrink-0">
          <h2 id="faq-heading" data-reveal className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-ink lg:text-[3.5rem]">
            Questions
          </h2>
          <p data-reveal className="hidden max-w-80 text-[17px] leading-normal text-ink lg:block">
            Anything else, reply to any digest and it reaches a person.
          </p>
        </div>
        <div data-reveal className="flex flex-1 flex-col gap-1.5 lg:gap-2">
          {QUESTIONS.map((item, i) => (
            <details
              key={item.q}
              name="faq"
              open={i === 0}
              className="group rounded-2xl bg-glacier-2 text-navy transition-colors duration-300 open:bg-lemon"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 text-lg font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:p-6 sm:text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden className="relative size-5 shrink-0">
                  <span className="absolute top-1/2 left-0 h-0.5 w-5 -translate-y-1/2 rounded bg-navy" />
                  <span className="absolute top-0 left-1/2 h-5 w-0.5 -translate-x-1/2 rounded bg-navy transition-transform duration-300 group-open:scale-y-0" />
                </span>
              </summary>
              <p className="max-w-[38.75rem] px-5 pb-5 text-base leading-[1.55] sm:px-6 sm:pb-6 sm:text-[17px]">{item.a}</p>
            </details>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
