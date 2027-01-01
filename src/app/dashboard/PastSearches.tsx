"use client";

import Link from "next/link";
import { useState } from "react";
import { ScoreBadge } from "@/components/ScoreBadge";
import { card, focusRing, outlineButton, textButton } from "./styles";

export type PastSearch = {
  id: string;
  day: string;
  time: string;
  roles: string[];
  extraRoles: string[];
  places: string[];
  remoteOnly: boolean;
  emailsDaily: boolean;
  matches: number;
  best: number | null;
  state: "running" | "failed" | "done";
};

/** Phones show this many until "Show … older searches". */
const PHONE_FIRST = 3;

function Found({ search }: { search: PastSearch }) {
  if (search.matches > 0) {
    return (
      <>
        <ScoreBadge score={search.best} />
        <span>
          {search.matches} {search.matches === 1 ? "match" : "matches"}
        </span>
      </>
    );
  }
  return (
    <span className="text-steel-deep">
      {search.state === "running" ? "Searching…" : search.state === "failed" ? "Didn’t finish" : "No strong matches"}
    </span>
  );
}

function Row({ search, hidden }: { search: PastSearch; hidden: boolean }) {
  const where = [search.places.length > 0 ? search.places.join(" · ") : "Anywhere in the world", search.remoteOnly && "Remote only"];
  const titles = search.roles.join(", ");
  return (
    <li
      className={`max-sm:rounded-2xl max-sm:border max-sm:border-steel max-sm:bg-white max-sm:p-5 max-sm:shadow-soft sm:grid sm:grid-cols-[5.5rem_minmax(0,1fr)_9.5rem] sm:items-center sm:gap-x-6 sm:px-6 sm:py-5 xl:grid-cols-[5.5rem_minmax(0,1fr)_11.5rem_auto] ${hidden ? "max-sm:hidden" : ""}`}
    >
      <p className="text-sm text-steel-deep max-sm:flex max-sm:min-h-6 max-sm:items-center max-sm:justify-between max-sm:gap-3 sm:leading-snug">
        <span>
          <span className="sm:block sm:text-[15px] sm:font-semibold sm:text-ink">{search.day}</span>
          <span className="sm:hidden">, </span>
          {search.time}
        </span>
        {search.emailsDaily && <DailyPill className="sm:hidden" />}
      </p>
      <div className="min-w-0 max-sm:mt-2">
        <h3 className="text-base font-semibold [overflow-wrap:anywhere] sm:text-[17px]">{titles}</h3>
        <p className="mt-0.5 text-sm text-steel-deep [overflow-wrap:anywhere]">{where.filter(Boolean).join(" · ")}</p>
        {search.extraRoles.length > 0 && (
          <p className="mt-0.5 text-sm text-steel-deep [overflow-wrap:anywhere]">Also from your CV: {search.extraRoles.join(", ")}</p>
        )}
        {search.emailsDaily && <DailyPill className="mt-1.5 max-sm:hidden" />}
      </div>
      <p className="flex items-center gap-2.5 text-[15px] max-sm:mt-3">
        <Found search={search} />
      </p>
      <div className="flex items-center gap-4 max-sm:mt-3 sm:col-start-2 sm:mt-3 xl:col-start-auto xl:mt-0">
        <Link href={`/results/${search.id}`} className={`${outlineButton} whitespace-nowrap`}>
          Open results<span className="sr-only">: {titles}</span>
        </Link>
        <Link href={`/?from=${search.id}#search`} className={`${textButton} whitespace-nowrap text-ink`}>
          Search again<span className="sr-only">: {titles}</span>
        </Link>
      </div>
    </li>
  );
}

function DailyPill({ className }: { className: string }) {
  return (
    <span className={`inline-block rounded-full bg-navy px-2.5 py-1 text-[13px] leading-4 font-semibold text-white ${className}`}>
      Emails daily at 7:00
    </span>
  );
}

export function PastSearches({ searches, total }: { searches: PastSearch[]; total: number }) {
  const [all, setAll] = useState(false);
  const older = searches.length - PHONE_FIRST;
  return (
    <section aria-labelledby="past-heading" className="max-lg:mt-2">
      <h2 id="past-heading" className="text-[1.375rem] font-semibold tracking-tight sm:text-2xl">
        Past searches
      </h2>
      {searches.length === 0 ? (
        <div className={`${card} mt-4 p-5 sm:p-7`}>
          <p className="text-[15px]">No searches yet. Your results will be listed here.</p>
          <Link href="/#search" className={`mt-4 inline-flex rounded-full bg-lemon px-4 py-2 font-semibold text-navy hover:bg-lemon-dark ${focusRing}`}>
            Start a search
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm leading-relaxed text-steel-deep sm:text-[15px]">
            Newest first. Your newest search runs again every morning at 7:00.
          </p>
          <ul className="mt-4 flex flex-col gap-5 sm:gap-0 sm:divide-y sm:divide-glacier-2 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-steel sm:bg-white sm:shadow-soft">
            {searches.map((search, i) => (
              <Row key={search.id} search={search} hidden={!all && i >= PHONE_FIRST} />
            ))}
          </ul>
          {older > 0 && !all && (
            <button type="button" onClick={() => setAll(true)} className={`${outlineButton} mt-5 min-h-11 w-full sm:hidden`}>
              Show {older} older {older === 1 ? "search" : "searches"}
            </button>
          )}
          {total > searches.length && (
            <p className={`mt-3 text-sm text-steel-deep ${all ? "" : "max-sm:hidden"}`}>
              Showing your newest {searches.length} of {total}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
