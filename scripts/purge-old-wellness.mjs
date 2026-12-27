#!/usr/bin/env node
// Retention for wellness data: permanently deletes HOP Client check-ins (daily and weekly pulse)
// and frozen weekly totals (portal_wellness_weeks) older than the retention period.
// Nothing else is touched: requests, points, profiles and accounts stay.
//
// Preview (the default, read-only):
//   DATABASE_URL=<database> npm run hop:purge-old-wellness
// Delete for real (cannot be undone):
//   CONFIRM_PURGE_WELLNESS=1 DATABASE_URL=<database> npm run hop:purge-old-wellness
//
// [CONFIRM retention period with counsel] 13 months keeps a full year for comparisons. Facility View
// only ever uses the last 8 finished weeks, and HOP Client's streak and 14-day charts need less.
import { neon } from '@neondatabase/serverless'

const RETENTION_MONTHS = 13

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Set DATABASE_URL.')
  process.exit(1)
}
const sql = neon(url)
const really = process.env.CONFIRM_PURGE_WELLNESS === '1'

// Cutoff as an America/New_York calendar day: rows on or after it are kept.
const [{ cutoff }] = await sql`
  SELECT ((NOW() AT TIME ZONE 'America/New_York')::date - make_interval(months => ${RETENTION_MONTHS}))::date::text AS cutoff
`

const hasWeeks = (await sql`SELECT to_regclass('portal_wellness_weeks') IS NOT NULL AS ok`)[0].ok
const [{ n: checkins }] = await sql`SELECT COUNT(*)::int AS n FROM portal_checkins WHERE day < ${cutoff}::date`
const weeks = hasWeeks ? (await sql`SELECT COUNT(*)::int AS n FROM portal_wellness_weeks WHERE week < ${cutoff}::date`)[0].n : 0

console.log(`Retention: ${RETENTION_MONTHS} months. Keeping everything from ${cutoff} (ET) on.`)
console.log(`Older than that: ${checkins} check-ins, ${weeks} frozen weekly totals.`)
if (!hasWeeks) console.log('(portal_wellness_weeks does not exist yet: run npm run db:migrate.)')

if (!really) {
  console.log('Preview only. Nothing was deleted. Set CONFIRM_PURGE_WELLNESS=1 to delete these rows permanently.')
  process.exit(0)
}

const [gone, goneWeeks] = await sql.transaction((tx) => [
  tx`DELETE FROM portal_checkins WHERE day < ${cutoff}::date RETURNING 1`,
  ...(hasWeeks ? [tx`DELETE FROM portal_wellness_weeks WHERE week < ${cutoff}::date RETURNING 1`] : []),
])
console.log(`Deleted ${gone.length} check-ins${hasWeeks ? ` and ${goneWeeks.length} frozen weekly totals` : ''}.`)
