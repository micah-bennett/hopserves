"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { REQUEST_SOURCE_LABEL } from "@hop/shared/brand";
import { fmtYmd, isYmd, monthOf, todayYmd, ymdOf, type CalEvent } from "@hop/shared/calendar";
import { ApiError, j, useJobs } from "@hop/shared/client";
import type { Job } from "@hop/shared/types";
import { DayAgenda, MonthCalendar } from "@hop/shared/ui/Calendar";
import { statusPill } from "@hop/shared/ui/StatusSteps";
import { requestWhen } from "@/lib/schedule";
import type { ConsoleRep, ConsoleRequest, JobsResponse, RequestsResponse } from "@/lib/types";

/*
 * Console → Calendar: every scheduled job by day, plus requests still waiting for dispatch on the
 * day the member asked for. Same data as the Console page (GET /api/jobs, GET /api/requests); no
 * new API. Jobs without a date are listed under "Not scheduled yet" with a link to schedule them.
 */

const OPEN = (x: Job) => x.status !== "completed" && x.status !== "declined";

export default function CalendarApp() {
  const [reps, setReps] = useState<ConsoleRep[]>([]);
  const { jobs, online, loaded } = useJobs<JobsResponse>({ onData: (r) => setReps(r.reps) });
  const [reqs, setReqs] = useState<ConsoleRequest[]>([]);
  const [month, setMonth] = useState(() => monthOf(todayYmd()));
  const [day, setDay] = useState(() => todayYmd());
  const [rep, setRep] = useState("all");
  const [showReqs, setShowReqs] = useState(true);

  const loadReqs = useCallback(async () => {
    try {
      setReqs((await j<RequestsResponse>("/api/requests")).requests);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) window.location.href = "/login";
    }
  }, []);
  useEffect(() => {
    loadReqs();
    const t = setInterval(loadReqs, 15000);
    return () => clearInterval(t);
  }, [loadReqs]);

  const repName = useCallback((id: string) => reps.find((r) => r.id === id)?.name ?? "Unassigned", [reps]);
  const mine = jobs.filter((x) => x.status !== "declined" && (rep === "all" || x.rep === rep));

  const events = useMemo<CalEvent[]>(() => {
    const ev: CalEvent[] = [];
    for (const x of mine) {
      if (!isYmd(x.date)) continue;
      const [label] = statusPill(x);
      ev.push({
        id: `job:${x.id}`,
        date: x.date,
        start: x.start,
        end: x.end,
        icon: x.icon,
        title: x.title,
        sub: `${repName(x.rep)} · ${x.client} · ${x.attn ? `Needs attention: ${x.attn.r}` : label}`,
        tone: x.attn ? "alert" : x.status === "completed" ? "done" : "job"
      });
    }
    if (showReqs && rep === "all") {
      for (const r of reqs) {
        if (r.status !== "new") continue;
        const w = requestWhen(r);
        if (!w) continue;
        ev.push({
          id: `req:${r.id}`,
          ...w,
          title: r.text,
          sub: `${r.member}${r.source ? ` · ${REQUEST_SOURCE_LABEL[r.source] ?? r.source}` : ""} · Waiting for dispatch`,
          tone: r.urgent || r.source === "safety" ? "alert" : "request"
        });
      }
    }
    return ev;
  }, [mine, reqs, showReqs, rep, repName]);

  const unscheduled = mine.filter((x) => OPEN(x) && !isYmd(x.date));
  const activeReps = reps.filter((r) => r.active);

  return (
    <section className="console on">
      <div className="chead">
        <div>
          <span className="tag n">Calendar</span>
          <h1 className="disp" style={{ marginTop: 10 }}>Every scheduled job, by day</h1>
          <p>Jobs on the day they&apos;re booked for, and waiting requests on the day the member asked for. Pick a day to see it in order.</p>
        </div>
      </div>

      <div className="row" style={{ gap: 8, margin: "0 0 14px", flexWrap: "wrap" }}>
        <span className={`tag ${online ? "s" : "g"}`}>{online ? "● Live" : online === false ? "Offline · retrying" : "Connecting..."}</span>
        <button className={`chip ${rep === "all" ? "on" : ""}`} onClick={() => setRep("all")} style={{ fontSize: 12, padding: "6px 11px" }}>All reps</button>
        {activeReps.map((r) => (
          <button key={r.id} className={`chip ${rep === r.id ? "on" : ""}`} onClick={() => setRep(r.id)} style={{ fontSize: 12, padding: "6px 11px" }}>{r.name}</button>
        ))}
        <label className="row" style={{ gap: 6, fontSize: 13, marginLeft: "auto", color: "var(--muted)", opacity: rep === "all" ? 1 : 0.5 }}>
          <input type="checkbox" checked={showReqs} disabled={rep !== "all"} onChange={(e) => setShowReqs(e.target.checked)} /> Show waiting requests
        </label>
      </div>

      <div className="cgrid">
        <div>
          <MonthCalendar wide month={month} onMonth={setMonth} selected={day} onSelect={setDay} events={events} legend={["job", "request", "alert", "done"]} />
        </div>
        <div>
          <div className="panel">
            <DayAgenda
              day={day}
              events={events}
              empty={loaded ? "Nothing booked for this day." : "Loading..."}
              action={(e) => {
                const [kind, id] = e.id.split(":");
                return (
                  <Link className="btn o" href={kind === "job" ? `/?job=${encodeURIComponent(id)}` : `/?request=${encodeURIComponent(id)}`}>
                    {kind === "job" ? "Open" : "Dispatch"}
                  </Link>
                );
              }}
            />
          </div>
          <div className="panel">
            <h2>Not scheduled yet</h2>
            <p className="ps">Open jobs without a date. Give each one a day so the rep and member see it on their calendars.</p>
            {unscheduled.length ? (
              unscheduled.map((x) => (
                <div key={x.id} className="netrow">
                  <div className="ico t">{x.icon}</div>
                  <div className="grow">
                    <b>{x.title}</b>
                    <small>{repName(x.rep)} · {x.window}{x.createdAt ? ` · sent ${fmtYmd(ymdOf(x.createdAt))}` : ""}</small>
                  </div>
                  <Link className="btn o" style={{ padding: "6px 10px", fontSize: 12 }} href={`/?job=${encodeURIComponent(x.id)}`}>Schedule</Link>
                </div>
              ))
            ) : (
              <p className="empty" style={{ padding: "8px 0" }}>{loaded ? "Every open job has a day." : "Loading..."}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
