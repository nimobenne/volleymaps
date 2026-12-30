// Moves the ten pins that sat 300 m to 4.2 km from their venue, and corrects
// the Marie Curtis Park address (#17).
//
// Every new point was read from OpenStreetMap on 2026-12-14 and again on
// 2026-12-30. A row that no longer holds the old value is skipped, so a pin
// fixed by hand in /admin is never overwritten. Safe to re-run.
//
// Usage:
//   node scripts/fix-venue-pins.mjs --dry-run (set DATABASE_URL)
//   node scripts/fix-venue-pins.mjs (set DATABASE_URL)

import { getSeedClient } from './lib/seed-client.mjs'
import { coordsError } from '../lib/coords.ts'

const dryRun = process.argv.includes('--dry-run')
const db = getSeedClient('fix-venue-pins.mjs')

const FIXES = [
  { slug: 'javelin-pakmen', was: { lat: 43.6108, lng: -79.6362 }, set: { lat: 43.646995, lng: -79.620074 }, source: 'OSM address point, 1775 Sismet Rd' },
  { slug: 'momentum-kings-court', was: { lat: 43.6195, lng: -79.5095 }, set: { lat: 43.615976, lng: -79.542156 }, source: 'OSM building, 1589 The Queensway' },
  { slug: 'marie-curtis-park', was: { lat: 43.5974, lng: -79.543 }, set: { lat: 43.58276, lng: -79.54344 }, source: 'OSM beach volleyball courts in Marie Curtis Park' },
  { slug: 'marie-curtis-park', was: { address: '20 Colonel Samuel Smith Park Dr' }, set: { address: '2 Forty Second St' }, source: 'OSM address point, 2 Forty Second St' },
  { slug: 'javelin-eastdale', was: { lat: 43.6641, lng: -79.3337 }, set: { lat: 43.665821, lng: -79.348798 }, source: 'OSM school, Eastdale Collegiate Institute' },
  { slug: 'tpasc-adult-drop-in', was: { lat: 43.7844, lng: -79.1916 }, set: { lat: 43.790776, lng: -79.193691 }, source: 'OSM sports centre, Toronto Pan Am Sports Centre' },
  { slug: 'lithuania-park-grass-vb', was: { lat: 43.6558, lng: -79.4575 }, set: { lat: 43.658655, lng: -79.462977 }, source: 'OSM park, Lithuania Park' },
  { slug: 'junction-pickup-volleyball', was: { lat: 43.6653, lng: -79.4769 }, set: { lat: 43.668238, lng: -79.479328 }, source: 'OSM park, Runnymede Park' },
  { slug: 'momentum-york-school', was: { lat: 43.6852, lng: -79.3892 }, set: { lat: 43.684593, lng: -79.393155 }, source: 'OSM school, The York School' },
  { slug: 'toronto-volleyball-centre', was: { lat: 43.7437, lng: -79.4742 }, set: { lat: 43.746512, lng: -79.474398 }, source: 'OSM sports centre, The Hangar' },
  { slug: 'rendezviews-sand-court', was: { lat: 43.6488, lng: -79.3937 }, set: { lat: 43.64911, lng: -79.38994 }, source: 'OSM address point, 229 Richmond St W' },
]

const invalid = FIXES.filter(f => 'lat' in f.set && coordsError(f.set.lat, f.set.lng))
if (invalid.length) {
  for (const f of invalid) console.error(`✗ ${f.slug}: ${coordsError(f.set.lat, f.set.lng)}`)
  process.exit(1)
}

const { data: venues, error } = await db.query('SELECT id, slug, address, lat, lng FROM venues')
if (error) { console.error('✗ venues:', error.message); process.exit(1) }

const holds = (row, values) => Object.entries(values).every(([field, value]) => row[field] === value)
const show = values => Object.values(values).join(', ')

const updates = []
for (const f of FIXES) {
  const venue = venues.find(v => v.slug === f.slug)
  if (!venue) console.log(`- SKIP ${f.slug}: no such venue`)
  else if (holds(venue, f.set)) console.log(`= ${f.slug}: already fixed`)
  else if (!holds(venue, f.was)) console.log(`- SKIP ${f.slug}: expected ${show(f.was)}, found ${show(Object.fromEntries(Object.keys(f.was).map(k => [k, venue[k]])))}`)
  else {
    updates.push({ ...f, id: venue.id })
    console.log(`~ ${f.slug}: ${show(f.was)} -> ${show(f.set)}\n    ${f.source}`)
  }
}
console.log(`\n${updates.length} of ${FIXES.length} to change`)

if (dryRun) { console.log('Dry run — nothing written.'); process.exit(0) }

let failed = 0
for (const u of updates) {
  const { error: updateError } = await db.update('venues', u.set, 'id', u.id)
  if (updateError) { console.error(`✗ ${u.slug}:`, updateError.message); failed++ }
}
console.log(`✓ ${updates.length - failed} updated${failed ? `, ${failed} failed` : ''}`)
if (failed) process.exit(1)
