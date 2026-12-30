// Syncs City of Toronto adult drop-in volleyball into venues + game_sessions.
//
// Source: City of Toronto open data, "Registered Programs and Drop In Courses
// Offering" (refreshed daily, ~6 weeks of schedule at a time). Read straight
// from the CKAN datastore as JSON so there is no CSV parsing and no snapshot
// to go stale in the repo.
//
// Re-runnable: city venues use a `city-` slug prefix, and every run wipes and
// rebuilds only those venues' sessions. Hand-curated venues are never touched,
// except that ATTACH_TO venues get the city's own sessions next to their others.
// Re-run it every few weeks — the city's window rolls forward and old sessions
// would otherwise linger on the map after they stop running.
//
// Usage:
//   node scripts/sync-toronto-dropin.mjs (set DATABASE_URL)
//   node scripts/sync-toronto-dropin.mjs --dry-run

import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { getSeedClient } from './lib/seed-client.mjs'
import { cityCost } from './lib/city-cost.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CKAN = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search'
const DROPIN_RESOURCE = 'c99ec04f-4540-482c-9ee4-efb38774eab4'
const LOCATIONS_RESOURCE = 'f23ac1ad-6f46-4b59-811f-eb34be9b1f7a'
const COURSE_TITLES = ['Volleyball', 'Volleyball (Women)']

// Already on the map under a hand-curated venue that lists these games itself.
const SKIP_LOCATION_IDS = new Set(['2773']) // TPASC
// On the map under a hand-curated venue: the city's games go there, so the
// building does not get a second pin.
const ATTACH_TO = { 3643: 'javelin-canoe-landing' } // Canoe Landing CRC

const DAYS = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 }
const GTA_BOUNDS = { latMin: 43.4, latMax: 44.1, lngMin: -79.9, lngMax: -78.9 }

const dryRun = process.argv.includes('--dry-run')

async function ckanAll(resourceId, filters) {
  const out = []
  for (let offset = 0; ; offset += 1000) {
    const url = `${CKAN}?resource_id=${resourceId}&limit=1000&offset=${offset}` +
      (filters ? `&filters=${encodeURIComponent(JSON.stringify(filters))}` : '')
    const res = await fetch(url)
    if (!res.ok) throw new Error(`CKAN ${res.status} for ${resourceId}`)
    const { result } = await res.json()
    out.push(...result.records)
    if (out.length >= result.total || result.records.length === 0) return out
  }
}

const num = v => {
  const n = parseInt(v, 10)
  return Number.isNaN(n) ? null : n
}

// VolleyMaps lists adult pickup. Drop youth programs, youth-capped programs,
// and 55+ programs — all are a different audience than the site serves.
function isAdult(row) {
  const lo = num(row['Age Min'])
  const hi = num(row['Age Max'])
  if (lo === null || lo < 16 || lo >= 55) return false
  if (hi !== null && hi < 24) return false
  return true
}

const pad = n => String(n).padStart(2, '0')
const hhmm = (h, m) => `${pad(h)}:${pad(m)}`

function slugify(name) {
  return 'city-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function addressOf(loc) {
  const clean = v => (v && v !== 'None' ? String(v) : '')
  return [clean(loc['Street No']), clean(loc['Street Name']), clean(loc['Street Type']), clean(loc['Street Direction'])]
    .filter(Boolean).join(' ')
}

// One CKAN row per occurrence. Collapse them into one weekly recurring session
// per (location, day, time-slot); a slot that only ever runs once becomes a
// one-off with a specific_date instead.
function toWeeklySessions(rows) {
  const groups = new Map()
  for (const r of rows) {
    const day = DAYS[r['DayOftheWeek']]
    if (day === undefined) continue
    const start = hhmm(r['Start Hour'], r['Start Minute'])
    const end = hhmm(r['End Hour'], r['End Min'])
    const key = [r['Location ID'], r['Course Title'], day, start, end, r['Age Min'], r['Age Max'], r['Section']].join('|')
    const g = groups.get(key)
    if (g) { g.dates.push(r['First Date']); continue }
    groups.set(key, {
      locationId: String(r['Location ID']),
      courseTitle: r['Course Title'],
      section: r['Section'],
      ageMin: r['Age Min'],
      ageMax: num(r['Age Max']),
      day, start, end,
      dates: [r['First Date']],
    })
  }
  const sessions = [...groups.values()].map(g => {
    const dates = g.dates.sort()
    return { ...g, first: dates[0], last: dates[dates.length - 1], occurrences: dates.length }
  })

  // Hybrid centres publish the same slot twice, once as walk-in and once as
  // reservable. That is one game, not two — merge them so the map shows a
  // single card. A program with an age limit stays apart: its price can differ.
  const bySlot = new Map()
  for (const s of sessions) {
    const slot = [s.locationId, s.day, s.start, s.end, s.ageMax].join('|')
    const seen = bySlot.get(slot)
    if (!seen) { bySlot.set(slot, { ...s, reservable: s.section === 'Reserve a Spot - Sports' }); continue }
    seen.reservable = true
    if (seen.section === 'Reserve a Spot - Sports') seen.section = s.section
    seen.occurrences = Math.max(seen.occurrences, s.occurrences)
    if (s.first < seen.first) seen.first = s.first
    if (s.last > seen.last) seen.last = s.last
  }
  return [...bySlot.values()]
}

function buildSessionRow(g, venueId) {
  // "Reserve a Spot" is how you get in the door, not a price, so it never decides
  // the cost and is called out in the notes. Keeping it as a third cost bucket
  // made those games unfilterable against the leagues, which charge real money.
  const needsBooking = g.section === 'Reserve a Spot - Sports'
  const oneOff = g.occurrences === 1
  const cost = cityCost({ locationId: g.locationId, ageMax: g.ageMax, needsBooking })
  const women = g.courseTitle.includes('Women')
  const noteParts = [
    `City of Toronto drop-in. ${g.ageMax ? `Ages ${g.ageMin} to ${g.ageMax}` : `${g.ageMin}+`}.`,
    cost.cost_type === 'paid' ? 'Adults (19+) pay the city drop-in fee at the front desk.' : '',
    needsBooking ? 'Reserve a spot online before attending.' : 'First come, first served.',
    !needsBooking && g.reservable ? 'A spot can also be reserved online.' : '',
    oneOff ? '' : `Runs ${g.first} to ${g.last}; city publishes about six weeks ahead.`,
  ]
  return {
    venue_id: venueId,
    // Title carries the programme only: day, time, level and venue each have
    // their own field and their own slot on the card.
    title: women ? 'City Drop-In (Women)' : 'City Drop-In',
    day_of_week: oneOff ? null : g.day,
    specific_date: oneOff ? g.first : null,
    start_time: g.start,
    end_time: g.end,
    recurring: !oneOff,
    skill_level: 'all',
    notes: noteParts.filter(Boolean).join(' '),
    contact_link: 'https://www.toronto.ca/explore-enjoy/parks-recreation/program-activities/sports/drop-in-sports-map/',
    ...cost,
    featured: false,
    // The city only publishes ~6 weeks out, so every imported session carries
    // the window it was published for. If this script is not re-run in time the
    // sessions retire themselves instead of advertising a schedule that has
    // already finished. Uses db/schema.sql.
    season_start: oneOff ? null : g.first,
    season_end: oneOff ? null : g.last,
  }
}

function check(venues, sessions, geocodes) {
  const fail = []
  const slugs = new Set()
  for (const v of venues) {
    if (slugs.has(v.slug)) fail.push(`duplicate slug: ${v.slug}`)
    slugs.add(v.slug)
    if (!v.address) fail.push(`${v.slug}: empty address`)
    if (v.lat < GTA_BOUNDS.latMin || v.lat > GTA_BOUNDS.latMax ||
        v.lng < GTA_BOUNDS.lngMin || v.lng > GTA_BOUNDS.lngMax) {
      fail.push(`${v.slug}: ${v.lat},${v.lng} is outside the GTA`)
    }
  }
  for (const s of sessions) {
    if (s.end_time <= s.start_time) fail.push(`${s.title}: end ${s.end_time} <= start ${s.start_time}`)
    if (s.recurring === (s.specific_date !== null)) fail.push(`${s.title}: recurring/specific_date disagree`)
    if (s.recurring && s.day_of_week === null) fail.push(`${s.title}: recurring with no day_of_week`)
  }
  const unused = Object.keys(geocodes).filter(id => !venues.some(v => v.locationId === id))
  if (unused.length) console.warn(`  note: ${unused.length} geocode(s) no longer referenced: ${unused.join(', ')}`)
  return fail
}

// ---- build ----------------------------------------------------------------

const geocodes = JSON.parse(readFileSync(join(HERE, 'data', 'toronto-rec-geocodes.json'), 'utf8'))

console.log('Fetching City of Toronto drop-in data...')
const dropInRows = (await Promise.all(
  COURSE_TITLES.map(t => ckanAll(DROPIN_RESOURCE, { 'Course Title': t }))
)).flat()
console.log(`  ${dropInRows.length} volleyball occurrences`)

const adultRows = dropInRows.filter(isAdult).filter(r => !SKIP_LOCATION_IDS.has(String(r['Location ID'])))
const weekly = toWeeklySessions(adultRows)
console.log(`  ${adultRows.length} adult occurrences -> ${weekly.length} weekly sessions`)

const locationRows = await ckanAll(LOCATIONS_RESOURCE)
const locations = new Map(locationRows.map(l => [String(l['Location ID']), l]))

const wantedIds = [...new Set(weekly.map(g => g.locationId))]
const missingGeo = wantedIds.filter(id => !geocodes[id])
if (missingGeo.length) {
  console.error('✗ No geocode for location IDs: ' + missingGeo.join(', '))
  console.error('  Add them to scripts/data/toronto-rec-geocodes.json, then re-run.')
  for (const id of missingGeo) console.error(`    ${id}: ${locations.get(id)?.['Location Name'] ?? '(unknown)'}`)
  process.exit(1)
}

const venues = wantedIds.filter(id => !ATTACH_TO[id]).map(id => {
  const loc = locations.get(id)
  const name = loc?.['Location Name'] ?? geocodes[id].name
  return {
    locationId: id,
    name,
    type: 'indoor',
    address: addressOf(loc ?? {}) || geocodes[id].address,
    city: 'Toronto',
    lat: geocodes[id].lat,
    lng: geocodes[id].lng,
    slug: slugify(name),
    approved: true,
    website: 'https://www.toronto.ca/explore-enjoy/parks-recreation/program-activities/sports/drop-in-sports-map/',
  }
})

const failures = check(venues, weekly.map(g => buildSessionRow(g, 'placeholder')), geocodes)
if (failures.length) {
  console.error('✗ Validation failed:')
  for (const f of failures) console.error('  ' + f)
  process.exit(1)
}
console.log(`✓ ${venues.length} venues, ${weekly.length} sessions passed validation`)
const attached = wantedIds.filter(id => ATTACH_TO[id]).map(id => ({ locationId: id, name: `${locations.get(id)?.['Location Name'] ?? id}, added to an existing venue`, slug: ATTACH_TO[id] }))

if (dryRun) {
  for (const v of [...venues, ...attached].sort((a, b) => a.name.localeCompare(b.name))) {
    const mine = weekly.filter(g => g.locationId === v.locationId)
    console.log(`  ${v.name} (${v.slug})`)
    for (const g of mine.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))) {
      const row = buildSessionRow(g, null)
      console.log(`      ${Object.keys(DAYS)[g.day]} ${g.start}-${g.end}  x${g.occurrences}  ${g.section}  ${row.cost_label ?? 'Free'}`)
    }
  }
  console.log('\nDry run — nothing written.')
  process.exit(0)
}

// ---- write ----------------------------------------------------------------

const db = getSeedClient('sync-toronto-dropin.mjs')

// Split into insert/update by slug rather than upserting on a conflict target:
// venues.slug has no unique index in any schema file in this repo, and
// onConflict would throw at runtime if it turns out there isn't one.
const slugs = [...venues, ...attached].map(v => v.slug)
const { data: existing, error: lookupError } = await db.query('SELECT id, slug FROM venues WHERE slug = ANY($1::text[])', [slugs])
if (lookupError) { console.error('✗ Venue lookup:', lookupError.message); process.exit(1) }

const idBySlug = Object.fromEntries(existing.map(v => [v.slug, v.id]))
// locationId is the City's id, not a venues column
const toRow = v => { const row = { ...v }; delete row.locationId; return row }
const toInsert = venues.filter(v => !idBySlug[v.slug]).map(toRow)
const toUpdate = venues.filter(v => idBySlug[v.slug])

if (toInsert.length) {
  const { data: inserted, error } = await db.insert('venues', toInsert)
  if (error) { console.error('✗ Venue insert:', error.message); process.exit(1) }
  for (const v of inserted) idBySlug[v.slug] = v.id
}
for (const { slug, ...fields } of toUpdate.map(toRow)) {
  const { error } = await db.update('venues', fields, 'slug', slug)
  if (error) { console.error(`✗ Venue update ${slug}:`, error.message); process.exit(1) }
}
console.log(`✓ ${toInsert.length} venues added, ${toUpdate.length} updated`)

const venueIdBySlug = idBySlug

// Replace only this script's own sessions, so a re-run swaps a stale schedule
// instead of stacking a second copy on top of it. Insert first, delete the old
// ids after: a failed insert leaves the previous schedule intact rather than
// leaving these venues empty.
const cityVenueIds = venues.map(v => venueIdBySlug[v.slug])
// An attached venue also holds the organizer's own games: only the city's are replaced there.
const known = attached.filter(v => venueIdBySlug[v.slug])
for (const v of attached) if (!known.includes(v)) console.warn(`  note: no venue ${v.slug}, so its city sessions are left out`)
const { data: oldRows, error: oldError } = await db.query(
  "SELECT id FROM game_sessions WHERE venue_id = ANY($1::uuid[]) OR (venue_id = ANY($2::uuid[]) AND title LIKE 'City Drop-In%')",
  [cityVenueIds, known.map(v => venueIdBySlug[v.slug])],
)
if (oldError) { console.error('✗ Reading old sessions:', oldError.message); process.exit(1) }

const sessionRows = weekly.flatMap(g => {
  const venue = [...venues, ...known].find(v => v.locationId === g.locationId)
  return venue ? [buildSessionRow(g, venueIdBySlug[venue.slug])] : []
})
const { error: sessionError } = await db.insert('game_sessions', sessionRows)
if (sessionError) { console.error('✗ Sessions (old schedule left in place):', sessionError.message); process.exit(1) }
console.log(`✓ ${sessionRows.length} sessions inserted`)

const oldIds = oldRows.map(r => r.id)
if (oldIds.length) {
  const { error: clearError } = await db.query('DELETE FROM game_sessions WHERE id = ANY($1::uuid[])', [oldIds])
  if (clearError) { console.error('✗ New sessions are in, but clearing the old ones failed (duplicates until re-run):', clearError.message); process.exit(1) }
  console.log(`✓ ${oldIds.length} old sessions removed`)
}
console.log('\n✓ Sync complete.')
