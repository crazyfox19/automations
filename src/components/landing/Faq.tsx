import { focusOnLight, heading, wrap } from "./shared";

const QUESTIONS = [
  {
    q: "Which job boards does it search?",
    a: "Himalayas, We Work Remotely, RemoteOK, Arbeitnow, Remotive, Jobicy, Working Nomads and JSearch. JSearch brings in roles listed on LinkedIn, Indeed and company career pages, so nothing is scraped directly.",
  },
  {
    q: "How is a job scored?",
    a: "An AI model finds the must-have skills in each ad and the same skills in your CV, each with a quote. We check that every quote is really there, then work out the score with fixed points for skills, level, title and place, so searching again with the same CV and choices gives a job the same score. 85 or more is a strong fit, 70 to 84 a reasonable one and 50 to 69 a partial one; lower scores are not shown. Jobs two or more levels from your CV, such as senior roles for a graduate, are left out before scoring. Every score comes with a one-line reason. Without a CV, jobs are scored on your job titles and places only.",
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
    <section
      id="questions"
      aria-labelledby="faq-heading"
      className={`${wrap} grid grid-cols-1 gap-9 py-[8.125rem] wide:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] wide:gap-20`}
    >
      <div>
        <h2 id="faq-heading" className={`${heading} text-navy`}>
          Questions
        </h2>
        <p className="hidden max-w-[20em] pt-6 text-xl wide:block">
          Anything else, reply to any digest and it reaches a person.
        </p>
      </div>
      <div className="grid content-start gap-3">
        {QUESTIONS.map((item, i) => (
          <details key={item.q} name="faq" open={i === 0} className="group rounded-[1.375rem] bg-white">
            <summary
              className={`cursor-pointer rounded-[1.375rem] px-[1.625rem] py-[1.375rem] text-xl font-semibold tracking-[-0.02em] text-navy group-open:pb-2.5 ${focusOnLight}`}
            >
              {item.q}
            </summary>
            <p className="px-[1.625rem] pb-[1.375rem]">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
