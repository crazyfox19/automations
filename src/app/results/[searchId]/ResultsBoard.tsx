"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScoreBadge } from "@/components/ScoreBadge";
import { JOBS_MAX, JOBS_PAGE, MIN_SCORE } from "@/lib/validation";

/** While a search runs, check every 1.5 seconds; once it's finished, every 15 (job statuses still change). */
const SEARCHING_MS = 1_500;
const REFRESH_MS = 15_000;
/** Runs take about 10 seconds. After 90, treat the search as finished even if n8n never marked it done. */
const SEARCH_LIMIT_MS = 90_000;
/** Statuses n8n sets when a search has ended (see the Search model in prisma/schema.prisma). */
const FINISHED = ["done", "failed", "no_cv_text"];

/** Names of the job boards, as the jobs table stores them. */
const SOURCE_NAMES: Record<string, string> = {
  himalayas: "Himalayas",
  weworkremotely: "We Work Remotely",
  remoteok: "RemoteOK",
  arbeitnow: "Arbeitnow",
  remotive: "Remotive",
  jobicy: "Jobicy",
  workingnomads: "Working Nomads",
  jsearch: "JSearch",
};

type Job = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  score: number | null;
  reason: string | null;
  url: string;
  source: string | null;
  status: string;
};

type Payload = {
  search: {
    status: string;
    roles: string[];
    extraRoles: string[];
    locations: string[];
    remoteOnly: boolean;
    createdAt: string;
  };
  /** The top jobs only; `total` counts them all. */
  jobs: Job[];
  total: number;
  fetchedAt: string;
};

type State =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "error"; last?: Payload }
  | { kind: "ready"; data: Payload };

const card = "rounded-2xl border border-steel bg-white shadow-soft";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

function StatusPill({ status }: { status: string }) {
  return (
    <span className="inline-flex rounded-full bg-glacier px-2.5 py-0.5 text-sm font-medium text-navy capitalize">
      {status}
    </span>
  );
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

const count = (n: number) => n.toLocaleString();

/** Uses the server's clock (fetchedAt), so a wrong clock on the phone can't stop or stretch the fast checks. */
function isSearching(data: Payload) {
  if (FINISHED.includes(data.search.status)) return false;
  return Date.parse(data.fetchedAt) - Date.parse(data.search.createdAt) < SEARCH_LIMIT_MS;
}

export function ResultsBoard({ searchId }: { searchId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const lastGood = useRef<Payload | undefined>(undefined);
  // How many jobs to ask for; "Show more" raises it and every refresh keeps it.
  const limit = useRef(JOBS_PAGE);
  // Only the newest request may update the page, so a slow refresh can't undo "Show more".
  const latest = useRef(0);
  // After "Show more", focus moves to the first new job.
  const focusIndex = useRef<number | null>(null);
  // Sets how soon the next check runs.
  const searching = useRef(true);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setRefreshing(true);
    try {
      const res = await fetch(`/api/searches/${searchId}/jobs?limit=${limit.current}`, { cache: "no-store" });
      if (request !== latest.current) return;
      if (res.status === 404) return setState({ kind: "notFound" });
      if (!res.ok) throw new Error(String(res.status));
      const data: Payload = await res.json();
      if (request !== latest.current) return;
      lastGood.current = data;
      searching.current = isSearching(data);
      setState({ kind: "ready", data });
    } catch {
      if (request === latest.current) setState({ kind: "error", last: lastGood.current });
    } finally {
      if (request === latest.current) setRefreshing(false);
    }
  }, [searchId]);

  const showMore = async (shown: number) => {
    limit.current = Math.min(limit.current + JOBS_PAGE, JOBS_MAX);
    focusIndex.current = shown;
    setLoadingMore(true);
    await load();
    setLoadingMore(false);
  };

  useEffect(() => {
    if (loadingMore || focusIndex.current === null) return;
    const index = focusIndex.current;
    focusIndex.current = null;
    // Both layouts are in the page; focus the link in the one that is showing.
    const links = document.querySelectorAll<HTMLElement>(`[data-job-link="${index}"]`);
    [...links].find((link) => link.offsetParent !== null)?.focus();
  }, [loadingMore]);

  useEffect(() => {
    // Load now, then again every 1.5 seconds while the search runs and every 15 after, while the tab is visible.
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Only the newest chain of checks schedules the next one, so hiding and showing the tab never doubles them.
    let chain = 0;
    const run = async (id: number) => {
      await load();
      if (id !== chain || document.hidden) return;
      timer = setTimeout(() => run(id), searching.current ? SEARCHING_MS : REFRESH_MS);
    };
    const restart = () => {
      clearTimeout(timer);
      chain += 1;
      if (!document.hidden) void run(chain);
    };
    timer = setTimeout(restart, 0);
    document.addEventListener("visibilitychange", restart);
    return () => {
      chain += 1;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [load]);

  if (state.kind === "loading") return <LoadingSkeleton />;

  if (state.kind === "notFound") {
    return (
      <div className={`${card} p-8`}>
        <h2 className="text-2xl font-semibold text-navy">We can’t find that search</h2>
        <p className="mt-2 text-ink">Check the link, or start a new search from the home page.</p>
      </div>
    );
  }

  const data = state.kind === "ready" ? state.data : state.last;
  const total = data?.total ?? 0;
  const shown = data?.jobs.length ?? 0;
  const running = data ? isSearching(data) : false;
  const every = running ? "1.5 seconds" : "15 seconds";
  const status = data?.search.status;
  const ended = status === "failed" || status === "no_cv_text";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ink">
          {/* Only the count is announced; the clock changes on every refresh. */}
          <span aria-live="polite">
            {data ? (
              <>
                {!running && !ended && "Finished: "}
                <strong className="font-semibold text-navy">{count(total)}</strong>{" "}
                {total === 1 ? "match" : "matches"}
                {running && " so far"}
                {shown < total && (
                  <>
                    , showing the top <strong className="font-semibold text-navy">{count(shown)}</strong>
                  </>
                )}
              </>
            ) : (
              "Couldn’t load your matches."
            )}
          </span>
          {data && <> · updated {timeLabel(data.fetchedAt)} · refreshes every {every}</>}
        </p>
        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className={`self-start rounded-full border border-navy bg-white px-4 py-2 font-medium text-navy hover:bg-glacier disabled:cursor-wait sm:self-auto ${focusRing}`}
        >
          {refreshing ? "Refreshing…" : "Refresh now"}
        </button>
      </div>

      {state.kind === "error" && (
        <p role="alert" className="rounded-xl border border-danger bg-white px-4 py-3 font-medium text-danger">
          The last refresh failed. We’ll keep trying every {every}.
        </p>
      )}

      {status === "failed" && (
        <p role="alert" className="rounded-xl border border-danger bg-white px-4 py-3 font-medium text-danger">
          Something went wrong with this search. Start a new search to try again.
        </p>
      )}

      {status === "no_cv_text" && <NoCvText />}

      {data && <SearchedFor search={data.search} />}

      {data && total === 0 && !ended &&
        (running ? <EmptyState search={data.search} /> : <NoMatches search={data.search} />)}

      {data && shown > 0 && <JobList jobs={data.jobs} />}

      {data && shown > 0 && shown < total && (
        <MoreJobs shown={shown} total={total} loading={loadingMore} onShowMore={() => showMore(shown)} />
      )}
    </div>
  );
}

function MoreJobs({
  shown,
  total,
  loading,
  onShowMore,
}: {
  shown: number;
  total: number;
  loading: boolean;
  onShowMore: () => void;
}) {
  if (shown >= JOBS_MAX) {
    return (
      <p className="text-ink">
        Showing the top {count(shown)} of {count(total)} matches. Lower scores aren’t listed.
      </p>
    );
  }
  const next = Math.min(JOBS_PAGE, Math.min(total, JOBS_MAX) - shown);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-ink">
        Showing the top {count(shown)} of {count(total)}, highest score first.
      </p>
      <button
        type="button"
        onClick={onShowMore}
        disabled={loading}
        className={`w-full rounded-full border border-navy bg-white px-4 py-2 font-medium text-navy hover:bg-glacier disabled:cursor-wait sm:w-auto ${focusRing}`}
      >
        {loading ? "Loading…" : `Show ${count(next)} more`}
      </button>
    </div>
  );
}

function searchedFor(search: Payload["search"]) {
  return (
    `${search.roles.join(", ")} roles${search.remoteOnly ? " (remote only)" : ""} ` +
    (search.locations.length > 0 ? `in ${search.locations.join(", ")}` : "anywhere in the world")
  );
}

/** What was searched, including the titles n8n added because they fit the CV. */
function SearchedFor({ search }: { search: Payload["search"] }) {
  return (
    <p className="-mt-3 text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">
      Searched for {searchedFor(search)}.
      {search.extraRoles.length > 0 && <> Also from your CV: {search.extraRoles.join(", ")}.</>}
    </p>
  );
}

function NoCvText() {
  return (
    <div className={`${card} p-8 sm:p-10`} role="alert">
      <h2 className="text-2xl font-semibold text-navy">We couldn’t read your CV</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink">
        The file has no text we can read. It may be a scanned picture of the pages. Save your CV as a PDF from Word or
        Google Docs, so its text can be selected, then search again.
      </p>
      <Link
        href="/#search"
        className={`mt-6 inline-flex rounded-full bg-lemon px-4 py-2 font-semibold text-navy hover:bg-lemon-dark ${focusRing}`}
      >
        Search again with another file
      </Link>
    </div>
  );
}

function NoMatches({ search }: { search: Payload["search"] }) {
  return (
    <div className={`${card} p-8 sm:p-10`}>
      <h2 className="text-2xl font-semibold text-navy">No strong matches this time</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink [overflow-wrap:anywhere]">
        We checked job boards for {searchedFor(search)}, and none scored {MIN_SCORE} or more against your CV. Your newest
        search runs again every morning at 7:00 Lagos time, and strong matches are emailed to you.
      </p>
      <Link
        href="/"
        className={`mt-6 inline-flex rounded-full border border-navy bg-white px-4 py-2 font-medium text-navy hover:bg-glacier ${focusRing}`}
      >
        Try other job titles or places
      </Link>
    </div>
  );
}

function EmptyState({ search }: { search: Payload["search"] }) {
  return (
    <div className={`${card} p-8 sm:p-10`}>
      <h2 className="text-2xl font-semibold text-navy">Searching for matches…</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink [overflow-wrap:anywhere]">
        We’re checking job boards for {searchedFor(search)}, then scoring each one against your CV. This usually
        takes about 10 seconds. Matches show up here automatically.
      </p>
      <div className="mt-6 h-2 w-full max-w-sm overflow-hidden rounded-full bg-glacier" aria-hidden>
        <div className="h-full w-1/3 animate-pulse rounded-full bg-navy motion-reduce:animate-none" />
      </div>
    </div>
  );
}

function JobList({ jobs }: { jobs: Job[] }) {
  return (
    <>
      {/* Phones: stacked cards */}
      <ul className="flex flex-col gap-3 md:hidden">
        {jobs.map((job, index) => (
          <li key={job.id} className={`${card} p-5`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-semibold text-navy [overflow-wrap:anywhere]">{job.title}</h3>
                <p className="mt-1 text-ink [overflow-wrap:anywhere]">{job.company}</p>
                {job.location && <p className="text-sm text-steel-deep [overflow-wrap:anywhere]">{job.location}</p>}
                <Source source={job.source} />
              </div>
              <ScoreBadge score={job.score} />
            </div>
            {job.reason && <p className="mt-3 text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">{job.reason}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <StatusPill status={job.status} />
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                data-job-link={index}
                className={`rounded-full bg-lemon px-4 py-2 text-sm font-semibold text-navy hover:bg-lemon-dark ${focusRing}`}
              >
                View job<span className="sr-only">: {job.title} at {job.company} (opens in new tab)</span>
              </a>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablet and up: table */}
      <div className={`${card} hidden overflow-x-auto md:block`}>
        <table className="w-full text-left">
          <caption className="sr-only">Matched jobs, highest score first</caption>
          <thead className="bg-navy text-white">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Role</th>
              <th scope="col" className="px-5 py-3 font-semibold">Company</th>
              <th scope="col" className="px-5 py-3 font-semibold">Location</th>
              <th scope="col" className="px-5 py-3 font-semibold">Score</th>
              <th scope="col" className="px-5 py-3 font-semibold">Status</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">Link</span></th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job, index) => (
              <tr key={job.id} className="border-t border-steel/50 align-top">
                <td className="px-5 py-4">
                  <span className="font-semibold text-navy [overflow-wrap:anywhere]">{job.title}</span>
                  {job.reason && <p className="mt-1 max-w-md text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">{job.reason}</p>}
                </td>
                <td className="px-5 py-4 text-ink [overflow-wrap:anywhere]">
                  {job.company}
                  <Source source={job.source} />
                </td>
                <td className="px-5 py-4 text-ink [overflow-wrap:anywhere]">{job.location ?? "—"}</td>
                <td className="px-5 py-4"><ScoreBadge score={job.score} /></td>
                <td className="px-5 py-4"><StatusPill status={job.status} /></td>
                <td className="px-5 py-4 text-right">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-job-link={index}
                    className={`inline-flex rounded-full bg-lemon px-4 py-2 text-sm font-semibold whitespace-nowrap text-navy hover:bg-lemon-dark ${focusRing}`}
                  >
                    View job<span className="sr-only">: {job.title} at {job.company} (opens in new tab)</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Source({ source }: { source: string | null }) {
  if (!source) return null;
  return <p className="text-sm text-steel-deep">via {SOURCE_NAMES[source] ?? source}</p>;
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading your matches" className="flex flex-col gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`${card} flex items-center gap-4 p-5`}>
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-glacier motion-reduce:animate-none" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-glacier motion-reduce:animate-none" />
          </div>
          <div className="h-7 w-12 animate-pulse rounded-full bg-glacier motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}
