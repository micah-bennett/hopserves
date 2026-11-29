#!/usr/bin/env node
// Clears all test data before launch: every Portal account except real console admins (the demo
// console@demo.hop goes too), every request, job, message, rating and facility. Run it once, right
// before going live.
//
//   DATABASE_URL=<database> npm run hop:reset-for-launch
//       Dry run (the default). Changes nothing: prints what would be deleted.
//   CONFIRM_RESET_FOR_LAUNCH=1 DATABASE_URL=<database> npm run hop:reset-for-launch
//       Deletes it, all in one transaction.
//   ...add INCLUDE_INQUIRIES=1 to also delete every website contact-form message (hop_inquiries).
//       Off by default: real enquiries may already be in there. Read the dry-run list first.
//   ...add KEEP_FACILITIES=1 to keep the facilities and their units (only their unit signals go).
//       HOP Client sign-up needs at least one facility to pick, and no screen creates one yet.
//
// Kept: console accounts (role 'console', not @demo.hop) and the old hop_* tables, which are never touched.
// Make a Neon branch (backup) first so this can be undone: see docs/portal/backend-guide.md.
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Set DATABASE_URL.')
  process.exit(1)
}
const sql = neon(url)
const confirm = process.env.CONFIRM_RESET_FOR_LAUNCH === '1'
const withInquiries = process.env.INCLUDE_INQUIRIES === '1'
const keepFacilities = process.env.KEEP_FACILITIES === '1'

const TABLES = [
  'portal_facilities', 'portal_units', 'portal_unit_signals', 'portal_users', 'portal_sessions',
  'portal_password_tokens', 'portal_login_codes', 'portal_staff_profiles', 'portal_customer_profiles',
  'portal_point_claims', 'portal_checkins', 'portal_redemptions', 'portal_game_plays',
  'portal_life_items', 'portal_interest', 'portal_requests', 'portal_jobs', 'portal_job_events',
  'portal_door_events', 'portal_proof_files', 'portal_support_actions', 'portal_messages',
  'portal_message_reads', 'portal_ratings', 'hop_inquiries'
]

async function counts() {
  const out = {}
  for (const t of TABLES) out[t] = Number((await sql.query(`SELECT count(*)::int AS n FROM ${t}`))[0].n)
  return out
}

const before = await counts()
const kept = await sql`SELECT email, first_name, last_name FROM portal_users WHERE role = 'console' AND lower(email) NOT LIKE '%@demo.hop' ORDER BY email`
const users = await sql`
  SELECT role, email, first_name, last_name, status, created_at::date::text AS created
  FROM portal_users WHERE NOT (role = 'console' AND lower(email) NOT LIKE '%@demo.hop') ORDER BY role, email`
const facilities = await sql`SELECT name, city FROM portal_facilities ORDER BY name`
const inquiries = await sql`
  SELECT created_at::date::text AS date, first_name, last_name, email, interest FROM hop_inquiries ORDER BY created_at`

console.log(`\nKEEPING ${kept.length} console account(s):`)
for (const u of kept) console.log(`  ${u.email}  (${u.first_name} ${u.last_name})`)
if (!kept.length) console.log('  none! Create one first with npm run hop:create-console-admin, or nobody can sign in to the Console.')

const demo = users.filter((u) => u.email.toLowerCase().endsWith('@demo.hop')).length
console.log(`\nDELETING ${users.length} account(s) (${demo} of them @demo.hop demo accounts):`)
for (const u of users.filter((u) => !u.email.toLowerCase().endsWith('@demo.hop'))) {
  console.log(`  ${u.role.padEnd(14)} ${u.email}  (${u.first_name} ${u.last_name}, ${u.status}, ${u.created})`)
}
if (demo) console.log(`  ...plus ${demo} @demo.hop accounts`)

console.log(`\n${keepFacilities ? 'KEEPING' : 'DELETING'} ${facilities.length} facilit${facilities.length === 1 ? 'y' : 'ies'} and their units${keepFacilities ? '' : ' (add KEEP_FACILITIES=1 to keep them)'}:`)
for (const f of facilities) console.log(`  ${f.name}${f.city ? `, ${f.city}` : ''}`)

console.log(`\nWebsite contact-form messages (hop_inquiries): ${inquiries.length}. ${withInquiries ? 'DELETING them.' : 'Kept (add INCLUDE_INQUIRIES=1 to delete).'}`)
for (const i of inquiries) console.log(`  ${i.date}  ${i.first_name} ${i.last_name} <${i.email}>  ${i.interest}`)

console.log('\nRows per table now:')
for (const [t, n] of Object.entries(before)) console.log(`  ${t.padEnd(26)} ${n}`)

if (!confirm) {
  console.log('\nDry run: nothing was deleted. Re-run with CONFIRM_RESET_FOR_LAUNCH=1 to delete the above.')
  process.exit(0)
}
if (!kept.length) {
  console.error('\nRefusing: there is no console account to keep. Create one first.')
  process.exit(1)
}

// Order matters only where there is no cascade. Jobs take their events, door events and proof files;
// users take sessions, tokens, codes, profiles, points, check-ins, reads, redemptions, game plays,
// life items and interest; facilities take units, unit signals and support actions.
await sql.transaction([
  sql`DELETE FROM portal_jobs`,
  sql`DELETE FROM portal_messages`,
  sql`DELETE FROM portal_ratings`,
  sql`DELETE FROM portal_support_actions`,
  sql`DELETE FROM portal_requests`,
  sql`DELETE FROM portal_users WHERE NOT (role = 'console' AND lower(email) NOT LIKE '%@demo.hop')`,
  keepFacilities ? sql`DELETE FROM portal_unit_signals` : sql`DELETE FROM portal_facilities`,
  // Console admins keep their accounts but start fresh: sign everyone out, clear old codes and links.
  sql`DELETE FROM portal_sessions`,
  sql`DELETE FROM portal_login_codes`,
  sql`DELETE FROM portal_password_tokens`,
  ...(withInquiries ? [sql`DELETE FROM hop_inquiries`] : [])
])

const after = await counts()
console.log('\nDone. Rows per table after:')
for (const [t, n] of Object.entries(after)) console.log(`  ${t.padEnd(26)} ${before[t]} -> ${n}`)
console.log('\nNext: npm run hop:check-separation')
