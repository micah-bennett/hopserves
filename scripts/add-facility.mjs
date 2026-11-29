#!/usr/bin/env node
// Adds a real organization (facility) and its units, so HOP Client staff can pick it at sign-up.
// No screen creates facilities yet; this is the way until the Console gets one.
//
//   FACILITY_NAME="Example Hospital" FACILITY_CITY="Poughkeepsie, NY" \
//   UNITS="Emergency Department; ICU; Med-Surg 3 North" \
//   DATABASE_URL=<database> npm run hop:add-facility
//
// UNITS is separated by semicolons. Re-running with the same name adds only units that are missing,
// so it is safe to run again to add a unit later.
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
const name = process.env.FACILITY_NAME?.trim()
const city = process.env.FACILITY_CITY?.trim() ?? ''
const units = (process.env.UNITS ?? '').split(';').map((u) => u.trim()).filter(Boolean)
if (!url || !name || !units.length) {
  console.error('Set DATABASE_URL, FACILITY_NAME and UNITS (semicolon-separated). FACILITY_CITY is optional.')
  process.exit(1)
}
const sql = neon(url)

let [facility] = await sql`SELECT id, city FROM portal_facilities WHERE lower(name) = lower(${name})`
if (facility) {
  console.log(`${name} already exists; adding any missing units.`)
} else {
  ;[facility] = await sql`INSERT INTO portal_facilities (name, city) VALUES (${name}, ${city}) RETURNING id`
  console.log(`Added ${name}${city ? `, ${city}` : ''}.`)
}
const existing = new Set(
  (await sql`SELECT lower(name) AS n FROM portal_units WHERE facility_id = ${facility.id}`).map((r) => r.n)
)
for (const u of units) {
  if (existing.has(u.toLowerCase())) {
    console.log(`  unit already there: ${u}`)
    continue
  }
  await sql`INSERT INTO portal_units (facility_id, name) VALUES (${facility.id}, ${u})`
  console.log(`  unit added: ${u}`)
}
