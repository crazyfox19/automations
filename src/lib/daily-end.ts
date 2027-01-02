import { shortDate } from "./dates";
import { lagosDay } from "./limits";

/** The 7:00 run follows a search for this many days. n8n has the same rule: "Load Searches To Run", "Load Wanted Titles". */
export const DAILY_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type DailyEnd = { date: string; ended: boolean };

/**
 * The last day a search's 7:00 email can come ("1 Feb"), and whether that day has passed. Counted in whole Lagos days,
 * so a search made on 2 Jan, at any hour, still runs on 1 Feb.
 */
export function dailyEnd(createdAt: Date, now = new Date()): DailyEnd {
  const last = new Date(lagosDay(createdAt).start.getTime() + DAILY_DAYS * DAY_MS);
  return { date: shortDate(last), ended: lagosDay(now).start > last };
}
