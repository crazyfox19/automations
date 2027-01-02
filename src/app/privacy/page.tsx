import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy · Job Search",
  description: "What Job Search keeps about you, where, why, and how to remove it.",
};

const textLink =
  "rounded font-semibold text-navy underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-navy";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-steel bg-white p-5 shadow-soft sm:p-7">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 leading-relaxed [overflow-wrap:anywhere]">{children}</div>
    </section>
  );
}

function List({ items }: { items: [what: string, more: ReactNode][] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map(([what, more]) => (
        <li key={what}>
          <strong className="font-semibold">{what}</strong> {more}
        </li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy" intro="What Job Search keeps about you, where, why, and how to remove it." />
      <main className="flex-1 bg-glacier">
        <div className="mx-auto max-w-[90rem] px-4 pt-6 pb-16 sm:px-8 sm:pt-12 sm:pb-24">
          <div className="flex max-w-[46rem] flex-col gap-4 sm:gap-6">
            <Part title="What we keep">
              <List
                items={[
                  ["If you sign in with Google:", "your name, email address and photo. We never see your Google password."],
                  ["If you sign up with your email:", "your name, email address and a scrambled copy of your password. We never keep the password itself, and can’t read it."],
                  ["Your CVs:", "the file, its text, and what we read from it: your level, years of work, country and job titles that fit."],
                  ["Your searches and results:", "the job titles and places you chose, the jobs we found and how each one scored. We keep a score to use it again for the same CV and job, and remove it with your CV or after 60 days unused."],
                  ["Your letters:", "the application emails and cover letters you asked for."],
                  ["Your CV check:", "the result of your last one, until you delete your CV or your account."],
                  ["Your sign-ins:", "when each device signed in, its browser and its internet address."],
                  ["On your device:", "a cookie that keeps you signed in and, if you hide the tips on your dashboard, one that remembers it."],
                ]}
              />
            </Part>
            <Part title="Where it’s kept">
              <p>In our own database. CV files are in a private Cloudflare R2 store.</p>
              <p>Our server also keeps a log of each search run, which can include your CV and its text. Logs are deleted after about 14 days.</p>
            </Part>
            <Part title="Why we keep it">
              <p>
                To match jobs to you, to write letters and check your CV when you ask, and to send your 7:00 email. There are no ads and no
                tracking.
              </p>
            </Part>
            <Part title="Who else gets it">
              <List
                items={[
                  [
                    "An AI model, through OpenRouter.",
                    "It gets your CV’s text and your chosen titles and places, to read your CV and score jobs. For a score, it only points out skills in the ad and in your CV; we check that they are really there and work out the score with fixed rules. When a CV is a picture, such as a photo, a screenshot or a PDF with no text in it, it gets the file itself, to read its text. For a letter, it gets the CV text, the job ad and your name. For a CV check, it gets the CV text, your chosen titles and up to 10 job ads. If your CV shows your email, phone number or address, they are part of that text.",
                  ],
                  ["Google.", "You can sign in with it. Your match emails, and the ones to confirm your email or set a new password, are sent through Gmail."],
                  [
                    "Anyone you give a results link to.",
                    "They see what you searched for, the jobs, and each score with its reason. A reason, or a title picked from your CV, can show something about your experience. They don’t see your name, email, CV or letters.",
                  ],
                ]}
              />
              <p>Nothing is sold, and it’s shared with no one else. Nothing goes to an employer unless you send it.</p>
            </Part>
            <Part title="How to remove it">
              <List
                items={[
                  [
                    "Your CVs:",
                    <>
                      press Delete under Your CV on your{" "}
                      <Link href="/dashboard" className={textLink}>
                        dashboard
                      </Link>
                      . Your CV check goes with them. We keep a note of when each CV was added and checked, to count your 10
                      CVs and 3 checks a day, until you delete your account.
                    </>,
                  ],
                  [
                    "Everything:",
                    <>
                      press Delete my account in{" "}
                      <Link href="/settings#data" className={textLink}>
                        Settings
                      </Link>
                      .
                    </>,
                  ],
                  [
                    "Or ask us:",
                    <>
                      email{" "}
                      <a href={`mailto:${CONTACT_EMAIL}`} className={textLink}>
                        {CONTACT_EMAIL}
                      </a>
                      .
                    </>,
                  ],
                ]}
              />
            </Part>
            <p className="text-sm text-steel-deep">Last changed 2 January 2027.</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
