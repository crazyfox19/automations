// Dates as the site writes them, in Lagos time like the 7:00 email and the daily limits.
const LAGOS = { timeZone: "Africa/Lagos" } as const;
const dayMonth = new Intl.DateTimeFormat("en-GB", { ...LAGOS, day: "numeric", month: "short" });
const dayMonthYear = new Intl.DateTimeFormat("en-GB", { ...LAGOS, day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("en-GB", { ...LAGOS, hour: "2-digit", minute: "2-digit" });

/** "30 Dec" */
export const shortDate = (date: Date) => dayMonth.format(date);

/** "Today" or "30 Dec", and "09:14" */
export function dayAndTime(date: Date, now = new Date()) {
  const today = dayMonthYear.format(date) === dayMonthYear.format(now);
  return { day: today ? "Today" : shortDate(date), time: time.format(date) };
}
