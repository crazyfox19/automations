import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { SearchForm, type Prefill } from "@/components/SearchForm";
import { savedCv } from "@/lib/account-cv";
import { shortDate } from "@/lib/dates";
import { findJobTitle } from "@/lib/job-titles";
import { resolvePlaces } from "@/lib/places";
import { db } from "@/lib/db";
import { searchQuota } from "@/lib/limits";
import { getAccount } from "@/lib/session";
import { heading, wrap } from "./shared";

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
      <p role="alert" className="rounded-[2.125rem] bg-white p-[clamp(1.25rem,3vw,2.375rem)] font-medium text-ink shadow-soft">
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
      aria-labelledby="search-heading"
      className={`${wrap} grid grid-cols-1 items-start gap-9 pt-[7.5rem] wide:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] wide:gap-20`}
    >
      <div>
        <h2 id="search-heading" className={`${heading} text-navy`}>
          Tell it what you’re after.
        </h2>
        <p className="max-w-[24em] pt-6 text-xl">
          It does the searching. Your results are ready in about 10 seconds, and new ones come every morning at 7:00.
        </p>
      </div>
      {/* Every "Start a search" and "New search" link lands on the form itself. */}
      <div id="search" className="scroll-mt-6 wide:scroll-mt-16">
        <div className="scroll-up">
          <Suspense fallback={<SearchForm account={null} loading />}>
            <AccountSearchForm searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="px-[clamp(1.25rem,3vw,2.375rem)] pt-6 text-[0.9375rem] text-steel-deep">
          Your CV is kept in a private store. The search gets a link to it that stops working after 7 days, and nothing
          is ever sent to an employer for you.
        </p>
      </div>
    </section>
  );
}
