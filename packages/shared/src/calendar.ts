/*
 * Calendar helpers shared by every Portal app. HOP's own data only: jobs, requests, shifts and life
 * reminders. Nothing here reads anyone's Google, Outlook or Apple calendar (that waits on the
 * privacy/HIPAA review in the IT handoff).
 *
 * Dates are "YYYY-MM-DD" calendar days and times are "HH:MM" 24 hour, both in HOP's local time
 * (America/New_York). They're never turned into instants, so a date never shifts by a day across
 * time zones.
 */

export const HOP_TZ = "America/New_York";

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const isYmd = (s: unknown): s is string => {
  if (typeof s !== "string" || !YMD.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};
export const isHm = (s: unknown): s is string => typeof s === "string" && HM.test(s);

/** A Date's own calendar day (as the device sees it) → "YYYY-MM-DD". */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "YYYY-MM-DD" → a local Date at noon (safe from DST edges). */
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (s: string, n: number) => {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

/** Today in HOP's time zone (or another one). */
export const todayYmd = (timeZone = HOP_TZ) => new Date().toLocaleDateString("en-CA", { timeZone });

/** An instant (ms) → its calendar day in HOP's time zone. */
export const ymdOf = (ms: number, timeZone = HOP_TZ) => new Date(ms).toLocaleDateString("en-CA", { timeZone });

/** "2026-12-30" → "Wed, Dec 30" (or with `long`, "Wednesday, December 30"). */
export function fmtYmd(s: string, long = false): string {
  if (!isYmd(s)) return s;
  return fromYmd(s).toLocaleDateString("en-US", long ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
}

/** "15:05" → "3:05 PM". Anything else passes through. */
export function fmtHm(t: string): string {
  if (!isHm(t)) return t;
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "7:30 to 8:00 AM", "11:30 AM to 1:00 PM", "3:00 PM" (start only), or "" with no start. */
export function fmtRange(start?: string, end?: string): string {
  if (!isHm(start)) return "";
  if (!isHm(end)) return fmtHm(start);
  const a = fmtHm(start);
  const b = fmtHm(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`;
}

/**
 * Free text → "HH:MM", or "" if it isn't a time: "3:05 PM", "3 pm", "15:05", "7:30a".
 * Used to read the time out of older requests and windows that only have text.
 */
export function parseClock(s: string): string {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m?\.?\s*$/i.exec(s) ?? /^\s*(\d{1,2}):(\d{2})\s*$/.exec(s);
  if (!m) return "";
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const ap = m[3]?.toLowerCase();
  if (min > 59 || h > 23 || (ap && (h < 1 || h > 12))) return "";
  if (ap) h = (h % 12) + (ap === "p" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** "3 to 5 PM", "10:30 AM to 12:30 PM", "7:30 - 8:00 AM" → start and end; {} if it doesn't parse. */
export function parseRange(s: string): { start?: string; end?: string } {
  const parts = s.split(/\s+(?:to|-|–)\s+/i);
  if (parts.length !== 2) {
    const one = parseClock(s);
    return one ? { start: one } : {};
  }
  const endAp = /([ap])\.?\s*m?\.?\s*$/i.exec(parts[1])?.[1] ?? "";
  // "3 to 5 PM": the start borrows the end's AM/PM.
  const start = parseClock(parts[0]) && /[ap]/i.test(parts[0]) ? parseClock(parts[0]) : parseClock(`${parts[0]} ${endAp}m`) || parseClock(parts[0]);
  const end = parseClock(parts[1]);
  return start && end ? { start, end } : start ? { start } : {};
}

// ── Month grid ───────────────────────────────────────────────────────────────

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "YYYY-MM" of a day. */
export const monthOf = (s: string) => s.slice(0, 7);

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1, 12);
  return ymd(d).slice(0, 7);
}

export function fmtMonth(month: string): string {
  return fromYmd(`${month}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** The weeks (Monday first) covering a month, as days; days outside it are still listed. */
export function monthWeeks(month: string): string[][] {
  const first = fromYmd(`${month}-01`);
  let day = addDays(`${month}-01`, -((first.getDay() + 6) % 7));
  const weeks: string[][] = [];
  do {
    const w: string[] = [];
    for (let i = 0; i < 7; i++) {
      w.push(day);
      day = addDays(day, 1);
    }
    weeks.push(w);
  } while (monthOf(day) === month);
  return weeks;
}

/** Monday = 0 … Sunday = 6. */
export const weekdayIdx = (s: string) => (fromYmd(s).getDay() + 6) % 7;

// ── Events ───────────────────────────────────────────────────────────────────

/** How an event is coloured: shift, rest after nights, a job, a request, a reminder, or done/cancelled. */
export type CalTone = "shift" | "rest" | "job" | "request" | "life" | "done" | "alert";

export interface CalEvent {
  /** Unique across the calendar, e.g. "job:d1a2b3c4". */
  id: string;
  date: string;
  start?: string;
  end?: string;
  title: string;
  /** A second line: rep, status, client... */
  sub?: string;
  tone: CalTone;
  icon?: string;
}

/** Earliest first; all-day items (no start) first within a day. */
export const byTime = (a: CalEvent, b: CalEvent) => a.date.localeCompare(b.date) || (a.start ?? "").localeCompare(b.start ?? "") || a.title.localeCompare(b.title);

export function groupByDay(events: CalEvent[]): Map<string, CalEvent[]> {
  const m = new Map<string, CalEvent[]>();
  for (const e of [...events].sort(byTime)) {
    const list = m.get(e.date);
    if (list) list.push(e);
    else m.set(e.date, [e]);
  }
  return m;
}

// ── "Add to calendar" (.ics) ─────────────────────────────────────────────────

export interface IcsEvent {
  /** Stable id, so adding the same job twice updates it instead of duplicating it. */
  uid: string;
  title: string;
  date: string;
  start?: string;
  end?: string;
  description?: string;
  /** Where to open it in HOP. */
  url?: string;
}

/** RFC 5545 text escaping and 75-octet line folding. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > 74) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

/** US Eastern (the 2007+ rules), so calendar apps that need the zone spelled out (Outlook) read the TZID right. */
const VTIMEZONE = [
  "BEGIN:VTIMEZONE", `TZID:${HOP_TZ}`,
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0500", "TZOFFSETTO:-0400", "TZNAME:EDT", "DTSTART:20070311T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:-0400", "TZOFFSETTO:-0500", "TZNAME:EST", "DTSTART:20071104T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD",
  "END:VTIMEZONE"
];

const stamp = (d: string, t: string) => `${d.replace(/-/g, "")}T${t.replace(":", "")}00`;

/**
 * One .ics file for the events. Times are wall-clock in America/New_York (TZID); an event without
 * a start is all day. A missing end is an hour after the start; an end before the start is the
 * next day (overnight).
 */
export function icsFile(events: IcsEvent[]): string {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HOP//HOP Portal//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...VTIMEZONE];
  for (const e of events) {
    if (!isYmd(e.date)) continue;
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@hopserves.com`, `DTSTAMP:${now}`);
    if (isHm(e.start)) {
      let end = isHm(e.end) ? e.end : "";
      let endDate = e.date;
      if (!end) {
        const [h, m] = e.start.split(":").map(Number);
        const t = h * 60 + m + 60;
        end = `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
        if (t >= 1440) endDate = addDays(e.date, 1);
      } else if (end <= e.start) endDate = addDays(e.date, 1);
      lines.push(`DTSTART;TZID=${HOP_TZ}:${stamp(e.date, e.start)}`, `DTEND;TZID=${HOP_TZ}:${stamp(endDate, end)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, "")}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Saves an .ics file from the browser. The person's own calendar app takes it from there. */
export function downloadIcs(filename: string, events: IcsEvent[]): void {
  const blob = new Blob([icsFile(events)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
