import { SAMPLES } from "./shared";

/** The cards behind the glass. The ones with a score are the matches it passes over. */
const CARDS: { title: string; place: string; score?: number }[] = [
  { title: "Data Engineer", place: "Berlin" },
  { title: "QA Engineer", place: "Dubai" },
  { title: "Cloud Architect", place: "Toronto" },
  { title: "UX Writer", place: "Lagos" },
  { title: "ML Engineer", place: "Remote" },
  { title: "iOS Developer", place: "London" },
  { title: "Security Analyst", place: "Nairobi" },
  { title: "Site Reliability", place: "Austin" },
  { title: "Web Developer", place: "Accra" },
  { title: "Product Designer", place: "Toronto", score: 78 },
  { title: "Support Engineer", place: "Dublin" },
  { title: "Test Engineer", place: "Cape Town" },
  { title: "Technical Writer", place: "Oslo" },
  { title: "Data Analyst", place: "Remote", score: 86 },
  { title: "Site Reliability", place: "Madrid" },
  { title: "Product Manager", place: "Berlin" },
  { title: "Data Scientist", place: "Dubai" },
  { title: "Game Developer", place: "Toronto" },
  { title: "Senior Software Engineer", place: "London", score: 88 },
  { title: "Systems Engineer", place: "Remote" },
  { title: "Front-end Developer", place: "London" },
  { title: "BI Developer", place: "Nairobi" },
  { title: "Network Engineer", place: "Austin" },
  { title: "Scrum Master", place: "Accra" },
  { title: "Backend Engineer", place: "Lagos", score: 81 },
  { title: "Platform Engineer", place: "Dublin" },
  { title: "AI Trainer", place: "Cape Town" },
  { title: "Solutions Engineer", place: "Oslo" },
  { title: "Android Developer", place: "Delhi" },
  { title: "Design Engineer", place: "Madrid" },
];

function Cards({ cards, lit = false }: { cards: typeof CARDS; lit?: boolean }) {
  return (
    <div aria-hidden className={lit ? "lens-lit" : "lens-field"}>
      <div className="lens-cards">
        {cards.map(({ title, place, score }, i) => (
          <div key={i} className={`lens-card ${lit && score ? "is-match" : ""}`}>
            <b>{title}</b>
            <span>{place}</span>
            {lit && score && <em>{score}</em>}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The magnifying glass and the cards it crosses. See .lens-* in globals.css for its movement.
 * `still`: the finished picture from the start, with enough cards for a tall window.
 */
export function Lens({ still = false }: { still?: boolean }) {
  const match = SAMPLES[0];
  return (
    <div className={`lens-stage ${still ? "is-still" : ""}`}>
      <Cards cards={still ? [...CARDS, ...CARDS] : CARDS} />
      {!still && <Cards cards={CARDS} lit />}
      <div className="lens-glass">
        <svg aria-hidden viewBox="0 0 510 510">
          <path d="M121 487L66 583" stroke="#0B1F3A" strokeWidth="44" strokeLinecap="round" />
          <circle cx="255" cy="255" r="242" fill="none" stroke="#0B1F3A" strokeWidth="26" />
          <circle
            className="lens-arc"
            cx="255"
            cy="255"
            r="242"
            fill="none"
            stroke="#F5E663"
            strokeWidth="12"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - match.score}
            strokeLinecap="round"
            transform="rotate(-90 255 255)"
          />
        </svg>
        <div className="lens-window">
          <span className="sr-only">{match.score} out of 100</span>
          <span
            aria-hidden
            className="lens-count pr-[0.045em] text-[clamp(84px,11vw,156px)] leading-[0.9] font-semibold tracking-[-0.045em] text-navy"
          />
          <p className="text-[21px] leading-[1.2] font-semibold tracking-[-0.02em] text-navy">{match.title}</p>
          <p className="text-[15px] leading-[1.55] text-steel-deep wide:text-[17px]">
            {match.company}, {match.place}. Sample match.
          </p>
        </div>
      </div>
    </div>
  );
}
