"use client";

import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { focusOnDark } from "./shared";

type PanelProps = { lit: boolean };

const RESULTS = [
  { score: 88, title: "Senior Software Engineer", meta: "Lumen Finance · London, UK", status: "Drafted" },
  { score: 86, title: "Data Analyst", meta: "Kora Capital · Remote, worldwide", status: "Drafted" },
  { score: 81, title: "Backend Engineer", meta: "Brightline Logistics · Lagos, Nigeria", status: "New" },
  { score: 78, title: "Product Designer", meta: "Fieldnote · Toronto, Canada", status: "New" },
  { score: 74, title: "DevOps Engineer", meta: "Paper Lantern · Nairobi, Kenya", status: "New" },
  { score: 72, title: "QA Engineer", meta: "Halcyon Health · Dubai, UAE", status: "New" },
];

function Badge({ score, lit }: { score: number; lit: boolean }) {
  const tone = !lit ? "bg-navy text-glacier-4" : score >= 85 ? "bg-lemon text-navy" : "bg-glacier text-navy";
  return (
    <span className={`flex h-8 w-11 shrink-0 items-center justify-center rounded-lg text-[15px] font-bold tabular-nums ${tone}`}>
      {score}
    </span>
  );
}

function Title({ children, lit }: { children: ReactNode; lit: boolean }) {
  return <p className={`text-[15px] font-semibold sm:text-[17px] ${lit ? "text-ink" : "text-white"}`}>{children}</p>;
}

function Muted({ children, lit }: { children: ReactNode; lit: boolean }) {
  return <p className={`text-[13px] leading-[1.45] ${lit ? "text-steel-deep" : "text-glacier-4"}`}>{children}</p>;
}

function ApplyPanel({ lit }: PanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <Title lit={lit}>Apply by email</Title>
      <Muted lit={lit}>Data Analyst at Kora Capital · 86</Muted>
      <p className={`text-[15px] leading-normal ${lit ? "text-ink" : "text-glacier-4"}`}>
        Opens Gmail with your application to careers@koracapital.com already written. Attach your CV, then send.
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <span className={`rounded-full px-4 py-2 text-[13px] font-semibold ${lit ? "bg-lemon text-navy" : "bg-navy text-glacier-4"}`}>
          Apply by email
        </span>
        <span className={`rounded-full px-4 py-2 text-[13px] font-semibold ${lit ? "bg-glacier text-navy" : "bg-navy text-glacier-4"}`}>
          Use another email app
        </span>
      </div>
    </div>
  );
}

function DigestPanel({ lit }: PanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <Title lit={lit}>Your job matches: 6 roles scored 70+</Title>
      <Muted lit={lit}>From Job Search · 07:00</Muted>
      <ul className="flex flex-col gap-2">
        {RESULTS.slice(0, 5).map((r) => (
          <li key={r.title} className="flex items-center gap-3">
            <Badge score={r.score} lit={lit} />
            <span className={`min-w-0 truncate text-[13px] ${lit ? "text-ink" : "text-glacier-4"}`}>
              {r.title} · {r.meta.split(" · ")[0]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultsPanel({ lit }: PanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <Title lit={lit}>Your results</Title>
          <Muted lit={lit}>Search of 22 Dec · 6 roles</Muted>
        </div>
        <Muted lit={lit}>Updated 12s ago</Muted>
      </div>
      <ul className="flex flex-col">
        {RESULTS.map((r, i) => (
          <li
            key={r.title}
            className={`flex items-center gap-3 rounded-[10px] px-2 py-2.5 sm:gap-3.5 sm:py-3 ${lit && i === 1 ? "bg-mist" : ""}`}
          >
            <Badge score={r.score} lit={lit} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={`truncate text-[15px] font-semibold ${lit ? "text-ink" : "text-white"}`}>{r.title}</span>
              <span className={`truncate text-[13px] ${lit ? "text-steel-deep" : "text-glacier-4"}`}>{r.meta}</span>
            </span>
            <span
              className={`hidden shrink-0 rounded-full px-2 py-[3px] text-[13px] font-semibold sm:inline ${
                !lit ? "bg-navy text-glacier-4" : r.status === "Drafted" ? "bg-navy text-white" : "bg-glacier text-navy"
              }`}
            >
              {r.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DraftPanel({ lit }: PanelProps) {
  const text = lit ? "text-ink" : "text-glacier-4";
  return (
    <div className="flex flex-col gap-3">
      <Title lit={lit}>Draft: Application for Data Analyst</Title>
      <Muted lit={lit}>To: careers@koracapital.com · you attach your CV</Muted>
      <div className={`flex flex-col gap-2.5 text-[15px] leading-normal ${text}`}>
        <p>Hello Kora Capital team,</p>
        <p>
          I&rsquo;m applying for the Data Analyst role. For five years I&rsquo;ve built the dashboards finance
          teams use to close the month, mostly in SQL, dbt and Looker.
        </p>
        <p>My CV is attached. I&rsquo;d be glad to talk through it.</p>
      </div>
    </div>
  );
}

const PANELS = [
  {
    tab: "Apply",
    name: "Apply by email",
    body: "When a role takes applications by email, one button opens the email in your Gmail, addressed and written. Attach your CV and press Send. Nothing is ever sent for you.",
    Panel: ApplyPanel,
  },
  {
    tab: "Digest",
    name: "Morning digest",
    body: "Every day at 7:00, the roles that scored 50 or more, best match first, each with the reason for its score.",
    Panel: DigestPanel,
  },
  {
    tab: "Results",
    name: "Your results page",
    body: "Every role from your search, best match first. It keeps filling in while the search runs.",
    Panel: ResultsPanel,
  },
  {
    tab: "Draft",
    name: "Draft application",
    body: "Written from your CV for each role that lists an email address. It uses only facts from your CV.",
    Panel: DraftPanel,
  },
] as const;

/** Horizontal centre of a panel `offset` places away from the lit one (see .showcase-track in globals.css). */
function centreFor(offset: number) {
  const dim = "var(--lit) * var(--dim-scale)";
  if (offset === 0) return "var(--centre)";
  if (offset < 0) {
    const steps = -offset - 1;
    return `calc(var(--centre) - var(--lit) / 2 - var(--gap) - ${dim} / 2 - ${steps} * (${dim} + var(--gap)))`;
  }
  const steps = offset - 1;
  return `calc(var(--centre) + var(--lit) / 2 + var(--gap-r) + ${dim} / 2 + ${steps} * (${dim} + var(--gap)))`;
}

export function Showcase() {
  const [active, setActive] = useState(2);
  const baseId = useId();
  const current = PANELS[active];

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (active + (e.key === "ArrowRight" ? 1 : PANELS.length - 1)) % PANELS.length;
    setActive(next);
    document.getElementById(`${baseId}-tab-${next}`)?.focus();
  }

  return (
    <section id="results" aria-labelledby={`${baseId}-heading`} className="surface surface-navy scroll-mt-4 py-16 text-white lg:py-[10.625rem]">
      <h2 id={`${baseId}-heading`} className="sr-only">
        What you get
      </h2>
      <div className="showcase-track relative h-[29.5rem] sm:h-[31.5rem]">
        {PANELS.map(({ tab, Panel }, i) => {
          const offset = i - active;
          const lit = offset === 0;
          const style = {
            "--x": centreFor(offset),
            transform: `translate3d(calc(var(--x) - var(--lit) / 2), ${lit ? "0" : "var(--dim-drop)"}, 0) scale(${lit ? 1 : "var(--dim-scale)"})`,
          } as CSSProperties;
          return (
            <div
              key={tab}
              id={`${baseId}-panel-${i}`}
              role="tabpanel"
              aria-labelledby={`${baseId}-tab-${i}`}
              aria-hidden={!lit}
              style={style}
              className={`absolute top-0 left-0 w-[var(--lit)] origin-top rounded-2xl p-4 transition-[transform,background-color,box-shadow] duration-700 ease-[var(--ease-out-soft)] motion-reduce:transition-none sm:p-6 ${
                lit ? "bg-white shadow-lift" : "bg-navy-2 shadow-none"
              }`}
            >
              {/* Only the content is inert: the overlay below must still take a click. */}
              <div inert={!lit} className="showcase-content">
                <Panel lit={lit} />
              </div>
              {!lit && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  onClick={() => setActive(i)}
                  className="absolute inset-0 cursor-pointer rounded-2xl transition-colors duration-200 hover:bg-white/5"
                />
              )}
            </div>
          );
        })}

        <div className="showcase-text hidden lg:block">
          <ShowcaseText name={current.name} body={current.body} />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-4 px-5 lg:showcase-index lg:mt-14 lg:px-0">
        <div className="lg:hidden">
          <ShowcaseText name={current.name} body={current.body} />
        </div>
        <div role="tablist" aria-label="Show part of the service" className="flex gap-4 sm:gap-5" onKeyDown={onTabKey}>
          {PANELS.map(({ tab }, i) => (
            <button
              key={tab}
              id={`${baseId}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-controls={`${baseId}-panel-${i}`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              className={`min-h-11 rounded text-[15px] transition-colors duration-200 ${
                i === active ? "font-semibold text-lemon" : "text-steel hover:text-white"
              } ${focusOnDark}`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * The live region stays mounted so screen readers announce each change; only its content
 * remounts (keyed by name), so the new text fades in as the panels move.
 */
function ShowcaseText({ name, body }: { name: string; body: string }) {
  return (
    <div aria-live="polite">
      <div key={name} className="swap-in flex flex-col gap-2 lg:gap-3">
        <p className="text-2xl font-light tracking-[-0.012em] text-white">{name}</p>
        <p className="text-base leading-normal text-glacier">{body}</p>
      </div>
    </div>
  );
}
