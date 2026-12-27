"use client";
import { useMemo, useState } from "react";
import { downloadIcs, isYmd, monthOf, monthWeeks, todayYmd, weekdayIdx, type CalEvent, type IcsEvent } from "@hop/shared/calendar";
import { DayAgenda, MonthCalendar } from "@hop/shared/ui/Calendar";
import { usePhone } from "@hop/shared/ui/Phone";
import { CATS } from "@/lib/roles";
import type { MyReq } from "@/lib/types";
import { reqView } from "../bits";
import { useStaff } from "../store";

/*
 * My Month (Week tab → Month): the member's own shifts (from their saved pattern), their HOP
 * requests (on the day the Console booked, else the Week window they picked) and their Life Admin
 * reminders with a due date. Only the member's own data, from /api/me and /api/requests.
 * Nothing is read from an outside calendar: that's still Coming soon, pending the privacy review.
 */

/** The day a request sits on: the job's booked day, then the Week window the member picked. */
const reqDay = (r: MyReq) => (isYmd(r.jobDate) ? { date: r.jobDate!, start: r.jobStart ?? undefined, end: r.jobEnd ?? undefined } : isYmd(r.date) ? { date: r.date!, start: r.start, end: r.end } : null);

export function Month() {
  const { me, requests, go } = useStaff();
  const { toast } = usePhone();
  const [month, setMonth] = useState(() => monthOf(todayYmd()));
  const [day, setDay] = useState(() => todayYmd());
  const shift = me?.shift ?? null;

  const { events, ics } = useMemo(() => {
    const events: CalEvent[] = [];
    const ics = new Map<string, IcsEvent>();
    // Shifts on the visible weeks, from the member's own pattern.
    if (shift?.days.length) {
      for (const d of monthWeeks(month).flat()) {
        if (!shift.days.includes(weekdayIdx(d))) continue;
        events.push({ id: `shift:${d}`, date: d, start: shift.start, end: shift.end, title: shift.night ? "Night shift" : "Shift", tone: "shift" });
      }
    }
    for (const r of requests ?? []) {
      if (r.status === "cancelled") continue;
      const w = reqDay(r);
      if (!w) continue;
      const v = reqView(r);
      const id = `req:${r.id}`;
      const done = r.status === "completed" || r.jobStatus === "completed";
      events.push({ id, ...w, icon: CATS[r.cat]?.[0], title: r.text, sub: `HOP · ${v.label}${r.repFirst ? ` · ${r.repFirst}` : ""}`, tone: done ? "done" : r.attn ? "alert" : r.jobStatus ? "job" : "request" });
      if (!done) ics.set(id, { uid: `request-${r.id}`, title: `HOP: ${r.text}`, ...w, description: "Follow it live in HOP Client." });
    }
    for (const it of me?.life ?? []) {
      if (!it.dueOn || !isYmd(it.dueOn)) continue;
      const id = `life:${it.id}`;
      events.push({ id, date: it.dueOn, title: it.title, sub: it.done ? "Reminder · done" : "Reminder", tone: it.done ? "done" : "life" });
      if (!it.done) ics.set(id, { uid: `life-${it.id}`, title: it.title, date: it.dueOn, description: "A reminder from your HOP Client Life Admin list." });
    }
    return { events, ics };
  }, [shift, month, requests, me?.life]);

  const add = (id: string) => {
    const e = ics.get(id);
    if (!e) return;
    downloadIcs(e.uid, [{ ...e, url: window.location.origin }]);
    toast("Opening it in your calendar app.");
  };

  return (
    <>
      {me && !shift && (
        <div className="card" style={{ background: "var(--soft-sky)", borderColor: "#cfe3f7" }}>
          <h3>Add your shifts</h3>
          <p>Save your usual days and hours in You, and they show up on this calendar.</p>
          <button className="btn n w" style={{ marginTop: 12 }} onClick={() => go("you")}>Add my shifts</button>
        </div>
      )}
      <MonthCalendar
        month={month}
        onMonth={setMonth}
        selected={day}
        onSelect={setDay}
        events={events}
        legend={["shift", ["job", "HOP job"], ["request", "Requested"], "life", "done"]}
      />
      <DayAgenda
        day={day}
        events={events}
        empty={me && requests ? "Nothing on this day. Pick a window in Week and your next request lands here." : "Loading..."}
        action={(e) => (ics.has(e.id) ? <button className="btn o" aria-label={`Add ${e.title} to my calendar`} onClick={() => add(e.id)}>+ Calendar</button> : null)}
      />
      <p className="mock" style={{ textAlign: "left" }}>Only you see this. Requests show on the day HOP booked them, or the window you picked.</p>
    </>
  );
}
