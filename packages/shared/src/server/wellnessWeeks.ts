import "server-only";
import { sql } from "./db";

/*
 * Frozen weekly wellness totals (portal_wellness_weeks). Facility View and the HOP Client unit pulse
 * publish only finished weeks, and each finished week is computed once and kept: a published number
 * never changes afterwards, so two versions of it can't be compared to isolate one person's answers.
 *
 * Only aggregates (counts and sums) go in `data`. Callers decide what is shown; the privacy floor
 * still applies on the way out.
 */

export type WellnessScope = "facility" | "pulse";

/** Postgres "undefined_table": the v2.5 migration hasn't been applied yet. */
const missingTable = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "42P01";
let warned = false;

/**
 * The given weeks ("YYYY-MM-DD" Mondays) for one scope and key. Weeks not stored yet are built with
 * `compute` and stored; when two requests race, the first write wins and both read it back.
 * Without the table (migration not run) it computes everything and stores nothing, so it still
 * works, just without the freeze.
 */
export async function frozenWeeks<T>(
  scope: WellnessScope,
  key: string,
  weeks: string[],
  compute: (missing: string[]) => Promise<Map<string, T>>
): Promise<Map<string, T>> {
  if (!weeks.length) return new Map();
  let have: Map<string, T>;
  try {
    have = await read<T>(scope, key, weeks);
  } catch (e) {
    if (!missingTable(e)) throw e;
    if (!warned) {
      warned = true;
      console.warn("[wellness] portal_wellness_weeks is missing: run npm run db:migrate. Weekly totals are not frozen until then.");
    }
    return compute(weeks);
  }
  const missing = weeks.filter((w) => !have.has(w));
  if (!missing.length) return have;

  const fresh = await compute(missing);
  const rows = missing.filter((w) => fresh.has(w));
  if (rows.length) {
    await sql()`
      INSERT INTO portal_wellness_weeks (scope, key, week, data)
      SELECT ${scope}, ${key}, w, d
      FROM unnest(${rows}::date[], ${rows.map((w) => JSON.stringify(fresh.get(w)))}::jsonb[]) AS t(w, d)
      ON CONFLICT (scope, key, week) DO NOTHING
    `;
    for (const [w, d] of await read<T>(scope, key, rows)) have.set(w, d);
  }
  return have;
}

async function read<T>(scope: WellnessScope, key: string, weeks: string[]): Promise<Map<string, T>> {
  const rows = (await sql()`
    SELECT week::text AS week, data FROM portal_wellness_weeks
    WHERE scope = ${scope} AND key = ${key} AND week = ANY(${weeks}::date[])
  `) as { week: string; data: T }[];
  return new Map(rows.map((r) => [r.week, r.data]));
}
