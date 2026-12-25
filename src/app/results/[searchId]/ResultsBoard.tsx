"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ScoreBadge } from "@/components/ScoreBadge";

const REFRESH_MS = 15_000;

type Job = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  score: number | null;
  reason: string | null;
  url: string;
  status: string;
};

type Payload = {
  search: { status: string; roles: string[]; locations: string[]; remoteOnly: boolean; createdAt: string };
  jobs: Job[];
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

export function ResultsBoard({ searchId }: { searchId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const lastGood = useRef<Payload | undefined>(undefined);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/searches/${searchId}/jobs`, { cache: "no-store" });
      if (res.status === 404) return setState({ kind: "notFound" });
      if (!res.ok) throw new Error(String(res.status));
      const data: Payload = await res.json();
      lastGood.current = data;
      setState({ kind: "ready", data });
    } catch {
      setState({ kind: "error", last: lastGood.current });
    } finally {
      setRefreshing(false);
    }
  }, [searchId]);

  useEffect(() => {
    // Initial load, then every 15 seconds while the tab is visible.
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      clearInterval(timer);
      timer = setInterval(load, REFRESH_MS);
    };
    const onVisibility = () => {
      if (document.hidden) clearInterval(timer);
      else {
        load();
        start();
      }
    };
    const first = setTimeout(load, 0);
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ink" aria-live="polite">
          {data ? (
            <>
              <strong className="font-semibold text-navy">{data.jobs.length}</strong>{" "}
              {data.jobs.length === 1 ? "match" : "matches"} · updated {timeLabel(data.fetchedAt)} ·
              refreshes every 15 seconds
            </>
          ) : (
            "Couldn’t load your matches."
          )}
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
          The last refresh failed. We’ll keep trying every 15 seconds.
        </p>
      )}

      {data?.search.status === "failed" && (
        <p role="alert" className="rounded-xl border border-danger bg-white px-4 py-3 font-medium text-danger">
          This search was saved but the job finder didn’t start. Start a new search to try again.
        </p>
      )}

      {data && data.jobs.length === 0 && data.search.status !== "failed" && <EmptyState search={data.search} />}

      {data && data.jobs.length > 0 && <JobList jobs={data.jobs} />}
    </div>
  );
}

function EmptyState({ search }: { search: Payload["search"] }) {
  return (
    <div className={`${card} p-8 sm:p-10`}>
      <h2 className="text-2xl font-semibold text-navy">Searching for matches…</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-ink [overflow-wrap:anywhere]">
        We’re checking job boards for {search.roles.join(", ")} roles
        {search.remoteOnly ? " (remote only)" : ""}{" "}
        {search.locations.length > 0 ? `in ${search.locations.join(", ")}` : "anywhere in the world"}, then scoring
        each one against your CV. This usually takes a few minutes. New matches show up here
        automatically.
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
        {jobs.map((job) => (
          <li key={job.id} className={`${card} p-5`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-semibold text-navy [overflow-wrap:anywhere]">{job.title}</h3>
                <p className="mt-1 text-ink [overflow-wrap:anywhere]">{job.company}</p>
                {job.location && <p className="text-sm text-steel-deep [overflow-wrap:anywhere]">{job.location}</p>}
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
            {jobs.map((job) => (
              <tr key={job.id} className="border-t border-steel/50 align-top">
                <td className="px-5 py-4">
                  <span className="font-semibold text-navy [overflow-wrap:anywhere]">{job.title}</span>
                  {job.reason && <p className="mt-1 max-w-md text-sm leading-relaxed text-steel-deep [overflow-wrap:anywhere]">{job.reason}</p>}
                </td>
                <td className="px-5 py-4 text-ink [overflow-wrap:anywhere]">{job.company}</td>
                <td className="px-5 py-4 text-ink [overflow-wrap:anywhere]">{job.location ?? "—"}</td>
                <td className="px-5 py-4"><ScoreBadge score={job.score} /></td>
                <td className="px-5 py-4"><StatusPill status={job.status} /></td>
                <td className="px-5 py-4 text-right">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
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
