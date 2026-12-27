"use client";
import type { ReactNode } from "react";
import { WEEKDAYS, addMonths, fmtMonth, fmtRange, fmtYmd, groupByDay, monthOf, monthWeeks, todayYmd, type CalEvent, type CalTone } from "../calendar";

/*
 * Month calendar + day agenda for HOP's own data (jobs, requests, shifts, reminders). Works in the
 * phone shell (HOP Client, Rep App, Concierge Portal) and on desktop (Console). Styles: ".cal" in
 * styles/portal.css. Only data the signed-in user may already see is ever passed in.
 */

export const TONE_LABEL: Record<CalTone, string> = {
  shift: "Shift",
  rest: "Rest",
  job: "Job",
  request: "Request",
  life: "Reminder",
  done: "Done",
  alert: "Needs attention"
};

export function MonthCalendar({
  month,
  onMonth,
  selected,
  onSelect,
  events,
  legend,
  wide = false
}: {
  /** "YYYY-MM" */
  month: string;
  onMonth: (m: string) => void;
  /** "YYYY-MM-DD" */
  selected: string;
  onSelect: (day: string) => void;
  events: CalEvent[];
  /** Tones to explain under the grid, optionally with this app's own word for them. */
  legend?: (CalTone | [CalTone, string])[];
  /** Desktop: taller cells with a count. */
  wide?: boolean;
}) {
  const today = todayYmd();
  const days = groupByDay(events);
  return (
    <div className={`cal ${wide ? "wide" : ""}`}>
      <div className="cal-head">
        <button className="cal-nav" aria-label="Previous month" onClick={() => onMonth(addMonths(month, -1))}>‹</button>
        <b>{fmtMonth(month)}</b>
        <button className="cal-nav" aria-label="Next month" onClick={() => onMonth(addMonths(month, 1))}>›</button>
        {monthOf(today) !== month || selected !== today ? (
          <button
            className="cal-today"
            onClick={() => {
              onMonth(monthOf(today));
              onSelect(today);
            }}
          >
            Today
          </button>
        ) : null}
      </div>
      <div className="cal-grid" role="grid" aria-label={fmtMonth(month)}>
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-wd" role="columnheader">{w.slice(0, 1)}<i>{w.slice(1)}</i></span>
        ))}
        {monthWeeks(month).flat().map((d) => {
          const list = days.get(d) ?? [];
          const tones = [...new Set(list.map((e) => e.tone))].slice(0, 4);
          const cls = ["cal-day", monthOf(d) !== month && "out", d === today && "today", d === selected && "on"].filter(Boolean).join(" ");
          return (
            <button
              key={d}
              className={cls}
              role="gridcell"
              aria-selected={d === selected}
              aria-label={`${fmtYmd(d, true)}${list.length ? `, ${list.length} ${list.length === 1 ? "item" : "items"}` : ""}`}
              onClick={() => {
                if (monthOf(d) !== month) onMonth(monthOf(d));
                onSelect(d);
              }}
            >
              <b>{Number(d.slice(8))}</b>
              <span className="cal-dots">
                {tones.map((t) => <i key={t} className={`tone-${t}`} />)}
              </span>
              {list.length > 0 && <small className="cal-count">{list.length}</small>}
            </button>
          );
        })}
      </div>
      {legend && legend.length > 0 && (
        <div className="cal-legend">
          {legend.map((l) => {
            const [t, label] = typeof l === "string" ? [l, TONE_LABEL[l]] : l;
            return <span key={t}><i className={`tone-${t}`} />{label}</span>;
          })}
        </div>
      )}
    </div>
  );
}

/** The selected day's items, earliest first. `action` renders a button or link on an item. */
export function DayAgenda({
  day,
  events,
  empty = "Nothing on this day.",
  onOpen,
  action
}: {
  day: string;
  events: CalEvent[];
  empty?: string;
  onOpen?: (e: CalEvent) => void;
  action?: (e: CalEvent) => ReactNode;
}) {
  const list = groupByDay(events).get(day) ?? [];
  return (
    <div className="cal-agenda">
      <h3>{fmtYmd(day, true)}</h3>
      {list.length ? (
        list.map((e) => {
          const time = fmtRange(e.start, e.end) || "Any time";
          return (
            <div
              key={e.id}
              className={`cal-item tone-${e.tone} ${onOpen ? "click" : ""}`}
              role={onOpen ? "button" : undefined}
              tabIndex={onOpen ? 0 : undefined}
              onClick={onOpen ? () => onOpen(e) : undefined}
              onKeyDown={onOpen ? (k) => (k.key === "Enter" || k.key === " ") && (k.preventDefault(), onOpen(e)) : undefined}
            >
              <span className="cal-time">{time}</span>
              <span className="cal-body">
                <b>{e.icon ? `${e.icon} ` : ""}{e.title}</b>
                {e.sub && <small>{e.sub}</small>}
              </span>
              {action && <span className="cal-act" onClick={(x) => x.stopPropagation()}>{action(e)}</span>}
            </div>
          );
        })
      ) : (
        <p className="cal-empty">{empty}</p>
      )}
    </div>
  );
}
