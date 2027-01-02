import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { initials } from "@/lib/initials";
import { Footer } from "@/components/Footer";
import { PageHeader } from "@/components/PageHeader";
import { hasAnyCv, savedCv } from "@/lib/account-cv";
import { lastCheck } from "@/lib/cv-checks";
import { dailyEnd } from "@/lib/daily-end";
import { dayAndTime, shortDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { deviceName } from "@/lib/device";
import { getAccount } from "@/lib/session";
import { MIN_SCORE } from "@/lib/validation";
import { Announcer } from "@/components/Announcer";
import { ChangePassword } from "./ChangePassword";
import { DailyMatches } from "./DailyMatches";
import { DeleteAccount } from "./DeleteAccount";
import { Devices, SignOutHere } from "./SignOuts";
import { card, heading, link } from "./styles";

export const metadata: Metadata = {
  title: "Settings · Job Search",
  robots: { index: false },
};

const SECTIONS = [
  { id: "account", label: "Account" },
  { id: "devices", label: "Signed-in devices", short: "Devices" },
  { id: "emails", label: "Emails" },
  { id: "data", label: "Your data" },
];

/** "today at 09:14" or "30 Dec at 09:14", in its two parts. */
function when(date: Date): [day: string, time: string] {
  const { day, time } = dayAndTime(date);
  return [day === "Today" ? "today" : day, time];
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

async function load(userId: string) {
  const [sessions, newest, cv, anyCv, searches, matches, letters, { result: check }, ways] = await Promise.all([
    db().session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, userAgent: true, createdAt: true },
    }),
    db().search.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, roles: true, locations: true, remoteOnly: true, dailyEmails: true, createdAt: true },
    }),
    savedCv(userId),
    hasAnyCv(userId),
    db().search.count({ where: { userId } }),
    db().job.count({ where: { search: { userId }, score: { gte: MIN_SCORE } } }),
    db().letter.count({ where: { userId, body: { not: null } } }),
    lastCheck(userId),
    db().account.findMany({ where: { userId }, select: { providerId: true } }),
  ]);
  return { sessions, newest, cv, anyCv, searches, matches, letters, check, google: ways.some((w) => w.providerId === "google"), password: ways.some((w) => w.providerId === "credential") };
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="py-4 text-[15px] sm:grid sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-x-2">
      <dt className="font-semibold">{name}</dt>
      <dd className="mt-1 min-w-0 [overflow-wrap:anywhere] sm:mt-0 sm:flex sm:items-start sm:justify-between sm:gap-6">{children}</dd>
    </div>
  );
}

async function Sections() {
  const account = await getAccount();
  if (!account) redirect("/sign-in");
  const { sessions, newest, cv, anyCv, searches, matches, letters, check, google, password } = await load(account.id);

  const devices = sessions
    .map((session) => ({
      id: session.id,
      ...deviceName(session.userAgent),
      signedIn: when(session.createdAt),
      here: session.id === account.sessionId,
    }))
    .sort((a, b) => Number(b.here) - Number(a.here));
  const name = account.name.trim() || account.email;

  return (
    <Announcer>
      <section id="account" aria-labelledby="account-heading" className={card}>
        <h2 id="account-heading" className={heading}>
          Account
        </h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 sm:mt-5 sm:flex-nowrap">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <span aria-hidden className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lemon text-lg font-bold text-navy sm:size-14 sm:text-xl">
              {initials(name)}
              {account.image && (
                // From Google, as it is: nothing for Next to resize. The initials stay behind it in case it doesn't load.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={account.image} alt="" width={56} height={56} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover text-[0px]" />
              )}
            </span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="text-lg leading-snug font-semibold sm:text-xl">{name}</p>
              <p className="text-[15px] text-steel-deep">{account.email}</p>
              <p className="mt-1 inline-block rounded-full bg-glacier px-2.5 py-0.5 text-[13px] leading-5 font-medium text-navy">
                {google && password ? "Signs in with Google or a password" : password ? "Signed in with email and password" : "Signed in with Google"}
              </p>
            </div>
          </div>
          <SignOutHere />
        </div>
        {password && (
          <div className="mt-5 flex flex-col gap-4 border-t border-glacier pt-4 sm:flex-row sm:items-start sm:justify-between sm:gap-10 sm:pt-5">
            <div className="sm:max-w-[16rem]">
              <h3 className="font-semibold">Password</h3>
              <p className="mt-1 text-[15px] leading-relaxed">Changing it signs you out on your other devices.</p>
            </div>
            <ChangePassword />
          </div>
        )}
        {google && <div className="mt-5 flex flex-col gap-1.5 border-t border-glacier pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:pt-5">
          <p className="text-[15px] leading-relaxed">
            Your name and photo come from your Google account. Change them there, and they update here the next time you
            sign in.
          </p>
          <a href="https://myaccount.google.com" target="_blank" rel="noopener noreferrer" className={`${link} shrink-0`}>
            Open your Google account<span className="sr-only"> (opens in new tab)</span>
          </a>
        </div>}
      </section>

      <section id="devices" aria-labelledby="devices-heading" className={card}>
        <Devices devices={devices} />
      </section>

      <section id="emails" aria-labelledby="emails-heading" className={card}>
        <h2 id="emails-heading" className={heading}>
          Emails
        </h2>
        <DailyMatches
          on={newest?.dailyEmails ?? false}
          email={account.email}
          newest={newest && { id: newest.id, end: dailyEnd(newest.createdAt) }}
        />
        {newest && (
          <div className="mt-4 flex flex-col rounded-xl bg-mist px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5">
            <div className="min-w-0">
              <p className="text-sm text-steel-deep">Your newest search, {when(newest.createdAt).join(" at ")}</p>
              <p className="mt-0.5 text-[15px] font-semibold [overflow-wrap:anywhere]">
                {newest.roles.join(", ")} {newest.locations.length > 0 ? `in ${newest.locations.join("; ")}` : "anywhere in the world"}
                {newest.remoteOnly && ", remote only"}
              </p>
            </div>
            <Link href={`/results/${newest.id}`} className={`${link} shrink-0 self-start sm:self-auto`}>
              Open results
            </Link>
          </div>
        )}
        <p className="mt-4 text-sm leading-relaxed text-steel-deep">Every email has a link to stop it. We never email employers for you.</p>
      </section>

      <section id="data" aria-labelledby="data-heading" className={card}>
        <h2 id="data-heading" className={heading}>
          Your data
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed">What we keep about you, and how to remove it.</p>
        <dl className="mt-3 divide-y divide-glacier">
          <Row name="Saved CV">
            {cv ? (
              <>
                <span className="block">
                  {cv.name}, saved {shortDate(cv.savedAt)}
                </span>
                <Link href="/dashboard" className={`${link} shrink-0`}>
                  Manage on dashboard
                </Link>
              </>
            ) : (
              "None saved"
            )}
          </Row>
          <Row name="Searches">
            {searches > 0 ? `${count(searches, "search", "searches")} with ${count(matches, "match", "matches")}` : "None yet"}
          </Row>
          <Row name="Letters">{letters > 0 ? `${letters.toLocaleString("en")} written` : "None yet"}</Row>
          <Row name="CV check">{check ? `Last one ${check.day === "Today" ? "today" : check.day} at ${check.time}` : "None yet"}</Row>
          {google && <Row name="From Google">Your name, email and photo</Row>}
          {password && <Row name="From you">{google ? "A" : "Your name and email, and a"} scrambled copy of your password, never the password itself</Row>}
        </dl>
        <p className="mt-3 text-[15px] leading-relaxed">
          Kept in our own database. CV files sit in a private Cloudflare store. Your CV text, or the
          file itself when it’s a picture, goes to an AI model only to read it, score jobs, and write letters or check your CV when you ask. Nothing is sold or shared.
        </p>
        <p className="mt-2 sm:mt-4">
          <Link href="/privacy" className={link}>
            Read the privacy page
          </Link>
        </p>
        <div className="mt-3 flex flex-col gap-4 rounded-xl bg-[#fbeeec] p-4 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-6">
          <div>
            <h3 className="font-semibold text-danger">Delete your account</h3>
            <p className="mt-1 text-[15px] leading-relaxed">
              Removes your account, searches, matches, letters, CVs and CV check for good. Your daily email stops.
            </p>
          </div>
          <DeleteAccount kept={{ searches, matches, letters, savedCv: cv !== null, anyCv, check: check !== null }} />
        </div>
      </section>
    </Announcer>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" intro="Your account, where you’re signed in, your emails and your data." />
      <main className="settings flex-1 bg-glacier">
        <div className="mx-auto max-w-[90rem] px-4 pt-4 pb-16 sm:px-8 sm:pt-6 sm:pb-24 lg:grid lg:grid-cols-[15rem_minmax(0,57.5rem)] lg:items-start lg:gap-12 lg:pt-12">
          <nav aria-label="Settings sections" className="settings-nav lg:sticky lg:top-8">
            <ul className="flex flex-wrap gap-1.5 min-[390px]:gap-2 lg:flex-col lg:gap-1">
              {SECTIONS.map(({ id, label, short }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="flex min-h-11 items-center rounded-full bg-white px-3 text-sm font-medium text-ink sm:px-3.5 sm:text-[15px] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-navy lg:rounded-xl lg:bg-transparent lg:px-4 lg:hover:bg-white/60"
                  >
                    {short ? (
                      <>
                        <span className="lg:hidden">{short}</span>
                        <span className="hidden lg:inline">{label}</span>
                      </>
                    ) : (
                      label
                    )}
                  </a>
                </li>
              ))}
              <li className="mt-5 hidden lg:block">
                <Link href="/dashboard" className={`${link} px-4`}>
                  Back to dashboard
                </Link>
              </li>
            </ul>
          </nav>
          <div className="mt-4 flex min-w-0 flex-col gap-4 sm:gap-6 lg:mt-0">
            <Suspense fallback={<p role="status">Loading your settings…</p>}>
              <Sections />
            </Suspense>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
