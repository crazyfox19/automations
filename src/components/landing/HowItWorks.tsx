import { BOARDS, SAMPLES, heading, wrap } from "./shared";

/** Boards whose line is drawn in lemon, on top of the others. */
const LIT = [0, 4, 7];
const ROW = 52;
const HEIGHT = ROW * BOARDS.length;

function Line({ board }: { board: number }) {
  const y = ROW * (board + 0.5);
  const lit = LIT.includes(board);
  return (
    <path
      className="scroll-line"
      pathLength="1"
      d={`M0 ${y}C190 ${y} 150 ${HEIGHT / 2} 340 ${HEIGHT / 2}`}
      fill="none"
      stroke={lit ? "#F5E663" : "#B3CCE1"}
      strokeWidth={lit ? 9 : 5}
      strokeDasharray="1"
      strokeLinecap="round"
    />
  );
}

/** Eight boards on the left, drawn together into one short list on the right. */
export function HowItWorks() {
  const boards = BOARDS.map((_, i) => i);
  return (
    <section id="how" aria-labelledby="how-heading" className={`${wrap} pt-[8.75rem] pb-[9.375rem]`}>
      <h2 id="how-heading" className={`${heading} max-w-[11em] pb-16 text-navy`}>
        Eight boards go in. One short list comes out.
      </h2>
      <div className="grid grid-cols-1 items-center gap-[18px] wide:grid-cols-[13.125rem_minmax(0,1fr)_minmax(0,1.2fr)]">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[1.1875rem] font-medium text-navy wide:block">
          {BOARDS.map((board) => (
            <li key={board} className="wide:flex wide:h-[52px] wide:items-center wide:justify-end">
              {board}
            </li>
          ))}
        </ul>
        <svg
          aria-hidden
          viewBox={`0 0 340 ${HEIGHT}`}
          preserveAspectRatio="none"
          className="hidden w-full wide:block"
          style={{ height: HEIGHT }}
        >
          {[...boards.filter((i) => !LIT.includes(i)), ...LIT].map((i) => (
            <Line key={i} board={i} />
          ))}
        </svg>
        <div className="rounded-[2.125rem] bg-navy p-[18px]">
          <p id="how-sample" className="px-5 pt-0.5 pb-3 text-base font-medium text-glacier">
            Sample results
          </p>
          <ul aria-labelledby="how-sample" className="grid gap-2.5">
            {SAMPLES.map((job, i) => (
              <li
                key={job.title}
                className={`flex items-center gap-[18px] rounded-[1.25rem] px-5 py-[17px] ${i === 0 ? "bg-lemon text-navy" : "bg-navy-3 text-white"}`}
              >
                <span className="w-[52px] shrink-0 text-[2.125rem] leading-none font-semibold tracking-[-0.05em]">
                  {job.score}
                  <span className="sr-only"> out of 100</span>
                </span>
                <span className="min-w-0 leading-[1.3]">
                  <b className="block font-semibold">{job.title}</b>
                  {job.company}, {job.place}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
