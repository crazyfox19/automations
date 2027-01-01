/** Five short bars, one for each use left today. The text beside it says the same, so it is hidden from screen readers. */
export function Meter({ left, limit, wide = false }: { left: number; limit: number; wide?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 gap-1.5 ${wide ? "w-full sm:w-auto" : ""}`}>
      {Array.from({ length: limit }, (_, i) => (
        <span
          key={i}
          className={`h-2 rounded-full ${wide ? "flex-1 sm:w-7 sm:flex-none" : "w-5"} ${i < left ? "bg-navy" : "bg-glacier-3"}`}
        />
      ))}
    </span>
  );
}
