/** The job boards the workflow searches, in the order the page names them. */
export const BOARDS = [
  "Himalayas",
  "We Work Remotely",
  "RemoteOK",
  "Arbeitnow",
  "Remotive",
  "Jobicy",
  "Working Nomads",
  "JSearch",
] as const;

/** The same made-up jobs all down the landing page. Wherever they show, the page says they are samples. */
export const SAMPLES = [
  { score: 88, title: "Senior Software Engineer", company: "Lumen Finance", place: "London" },
  { score: 86, title: "Data Analyst", company: "Kora Capital", place: "Remote" },
  { score: 81, title: "Backend Engineer", company: "Brightline Logistics", place: "Lagos" },
  { score: 78, title: "Product Designer", company: "Fieldnote", place: "Toronto" },
] as const;

export const focusOnDark =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon";
export const focusOnLight =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

/** The landing page's column, its section headings and its buttons. */
export const wrap = "mx-auto w-full max-w-[85rem] px-[clamp(1.125rem,3.4vw,3rem)]";
export const heading =
  "text-[clamp(2.375rem,5vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.05em] text-balance";
const buttonShape =
  "inline-flex items-center justify-center rounded-2xl font-semibold whitespace-nowrap transition-[transform,background-color] duration-300 ease-out-soft hover:-translate-y-[3px] active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0";
const buttonSize = "min-h-[3.375rem] px-[1.625rem] text-[1.0625rem]";
const lemon = "bg-lemon text-navy hover:bg-lemon-light";
export const lemonButton = `${buttonShape} ${buttonSize} ${lemon}`;
export const navyButton = `${buttonShape} ${buttonSize} bg-navy text-white`;
/** The one in the navbar. */
export const smallLemonButton = `${buttonShape} min-h-[2.875rem] px-3.5 text-[0.9375rem] sm:px-5 sm:text-base ${lemon}`;
