// ≥85 lemon fill, 70–84 glacier fill, navy text on both (12.9:1 and 13.6:1).
// Below 70 (or unscored): white with a steel border.
export function ScoreBadge({ score }: { score: number | null }) {
  const style =
    score === null
      ? "bg-white text-steel-deep ring-1 ring-steel ring-inset"
      : score >= 85
        ? "bg-lemon text-navy"
        : score >= 70
          ? "bg-glacier text-navy"
          : "bg-white text-navy ring-1 ring-steel ring-inset";

  return (
    <span
      className={`inline-flex min-w-12 items-center justify-center rounded-full px-2.5 py-1 text-sm font-semibold tabular-nums ${style}`}
      aria-label={score === null ? "Not scored yet" : `Match score ${score} out of 100`}
    >
      {score ?? "–"}
    </span>
  );
}
