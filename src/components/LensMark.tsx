/**
 * The logo: a magnifying glass whose lens is a clock. The frame takes the text colour,
 * so it is white on navy and navy on light backgrounds.
 */
export function LensMark({ className = "", glass = "#F5E663" }: { className?: string; glass?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={`shrink-0 ${className}`}>
      <path d="M17.5 23.5L10.2 36.2" stroke="currentColor" strokeWidth="5.4" strokeLinecap="round" />
      <circle cx="22.5" cy="15.5" r="12.6" fill={glass} stroke="currentColor" strokeWidth="4.2" />
      <path d="M22.5 8.6V15.5L19.2 21.2" fill="none" stroke="#0B1F3A" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
