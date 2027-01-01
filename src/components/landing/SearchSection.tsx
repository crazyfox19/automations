import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Reveal } from "@/components/Reveal";
import { SearchForm, type Prefill } from "@/components/SearchForm";
import { savedCv } from "@/lib/account-cv";
import { shortDate } from "@/lib/dates";
import { findJobTitle } from "@/lib/job-titles";
import { resolvePlaces } from "@/lib/places";
import { db } from "@/lib/db";
import { searchQuota } from "@/lib/limits";
import { getAccount } from "@/lib/session";

const NEXT = [
  { when: "In about 10 seconds", what: "your results page fills with scored roles." },
  { when: "Every morning at 7:00", what: "new matches land in your inbox." },
  { when: "Whenever a role takes email applications", what: "the email is written, ready to open in your Gmail." },
];

type Params = { searchParams: PageProps<"/">["searchParams"] };

/** "Search again" on the dashboard: /?from=<search id> fills the form in from one of the person's own searches. */
async function prefillFrom(from: string | string[] | undefined, userId: string): Promise<Prefill | null> {
  if (typeof from !== "string" || !z.uuid().safeParse(from).success) return null;
  const search = await db().search.findFirst({
    where: { id: from, userId },
    select: { id: true, roles: true, places: true, remoteOnly: true },
  });
  if (!search) return null;
  const stored = z.array(z.object({ id: z.string() })).safeParse(search.places).data ?? [];
  return {
    id: search.id,
    // Titles and places that are still on the lists.
    roles: search.roles.flatMap((role) => findJobTitle(role)?.label ?? []),
    places: stored.flatMap(({ id }) => resolvePlaces([id])?.map((p) => ({ id: p.id, label: p.label })) ?? []),
    remoteOnly: search.remoteOnly,
  };
}

async function loadForm({ searchParams }: Params) {
  const account = await getAccount();
  if (!account) return null;
  const { from } = await searchParams;
  const [prefill, cv, quota, latest] = await Promise.all([
    prefillFrom(from, account.id),
    savedCv(account.id),
    searchQuota(account),
    db().search.findFirst({
      where: { userId: account.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, dailyEmails: true },
    }),
  ]);
  return { account, quota, latest, prefill, saved: cv && { name: cv.name, savedOn: shortDate(cv.savedAt) } };
}

/** The form for whoever is signed in, or locked behind "Sign in to search". */
async function AccountSearchForm(params: Params) {
  const form = await loadForm(params).catch((error) => {
    unstable_rethrow(error);
    console.error("loading the search form failed", error);
    return "failed" as const;
  });
  if (form === "failed") {
    return (
      <p role="alert" className="rounded-2xl border border-steel bg-white p-5 font-medium text-ink shadow-soft sm:p-10">
        Search is not available right now. Reload the page in a minute.
      </p>
    );
  }
  if (!form) return <SearchForm account={null} />;
  return <SearchForm key={`${form.account.id} ${form.prefill?.id ?? ""}`} {...form} />;
}

export function SearchSection({ searchParams }: Params) {
  return (
    <section
      id="search"
      aria-labelledby="search-heading"
      className="surface surface-light scroll-mt-4 px-4 py-24 sm:px-8 lg:py-40"
    >
      <Reveal className="mx-auto grid max-w-[86rem] grid-cols-1 gap-7 lg:grid-cols-[29.375rem_minmax(0,1fr)] lg:gap-24">
        <div className="contents lg:flex lg:flex-col lg:gap-10">
          <h2
            id="search-heading"
            data-reveal
            className="order-1 text-2xl leading-[1.2] font-medium tracking-[-0.02em] sm:text-[2rem]"
          >
            <span className="block text-steel-deep">Tell it what you&rsquo;re after.</span>
            <span className="block text-ink">It does the searching.</span>
          </h2>
          <div data-reveal className="order-3 flex flex-col gap-2.5 lg:gap-10">
            <p className="text-base leading-[1.55] text-ink sm:text-[17px]">
              Your CV is kept in a private store. The search gets a link to it that stops working
              after 7 days, and nothing is ever sent to an employer for you.
            </p>
            <div>
              <h3 className="mb-3.5 hidden text-[17px] font-semibold text-ink lg:block">After you press Search</h3>
              <ul className="flex flex-col gap-2.5 lg:gap-3.5">
                {NEXT.map((item) => (
                  <li key={item.when} className="rounded-xl bg-glacier-2/90 px-3.5 py-3 text-[15px] text-ink lg:px-[18px] lg:py-3.5">
                    <strong className="block font-semibold">{item.when}</strong>
                    {item.what}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div data-reveal className="order-2">
          <Suspense fallback={<SearchForm account={null} loading />}>
            <AccountSearchForm searchParams={searchParams} />
          </Suspense>
        </div>
      </Reveal>
    </section>
  );
}
