import { fmtRange, isYmd, parseClock } from "@hop/shared/calendar";
import type { ConsoleRequest } from "./types";

/** The day and time a waiting request asks for: a HOP Client Week window, or a concierge form date. */
export function requestWhen(r: ConsoleRequest): { date: string; start?: string; end?: string } | null {
  if (isYmd(r.date)) return { date: r.date, start: r.start, end: r.end };
  if (r.details && isYmd(r.details.dateNeeded)) return { date: r.details.dateNeeded, start: parseClock(r.details.timeNeeded) || undefined };
  return null;
}

/** The rep-facing window text for a schedule: "7:30 to 8:00 AM", or the fallback when there's no time. */
export const windowText = (start: string, end: string, fallback: string) => fmtRange(start, end) || fallback;
