// Corrects the non-city indoor sessions that showed wrong times, prices or
// ended games (#18). Every value was read from the organizer's own page on the
// CHECKED date; the link is next to each change.
//
// A row that no longer holds the old values is skipped, so an edit made in
// /admin is never overwritten. Safe to re-run. Old notes are not printed.
//
// season_start / season_end are the first and last dates the organizer lists,
// the same way sync-toronto-dropin.mjs writes them.
//
// Usage:
//   node scripts/fix-indoor-sessions.mjs --dry-run (set DATABASE_URL)
//   node scripts/fix-indoor-sessions.mjs (set DATABASE_URL)

import { getSeedClient } from './lib/seed-client.mjs'

const dryRun = process.argv.includes('--dry-run')
const db = getSeedClient('fix-indoor-sessions.mjs')

const CHECKED = '2026-12-30'
// Organizers change their schedule every few weeks: old findings must not be written.
const GOOD_UNTIL = '2027-01-15'

const JAVELIN = 'https://www.javelinsportsinc.com/venues/'
const TPASC = 'https://www.tpasc.ca/item/'
const MOMENTUM = 'https://www.momentumvolleyball.ca/adult-drop-in'
const TMU = 'https://www.torontomu.ca/recreation/schedules/drop-in-sports-schedule/'

const [SUN, MON, TUE, WED, THU, FRI, SAT] = [0, 1, 2, 3, 4, 5, 6]
const game = (title, day_of_week, start_time, end_time, rest = {}) => ({ title, day_of_week, start_time, end_time, ...rest })

// was: how the row looks today. A field that is set but missing from `was` must be empty now.
const UPDATES = [
  {
    slug: 'javelin-pakmen', source: `${JAVELIN}pakmen-courts`,
    was: game('Javelin Drop-In', MON, '20:00', '22:00', { cost_cents: 1050, cost_label: '$10.50–12.29' }),
    set: { cost_label: '$10.50–12.59', notes: 'High Rec $12.59, Recreational $10.50 (South Building). 18+. Book via Javelin app.' },
  },
  {
    slug: 'javelin-pakmen', source: `${JAVELIN}pakmen-courts`,
    was: game('Javelin Drop-In', THU, '22:00', '23:59', { skill_level: 'competitive', cost_cents: 1050, cost_label: '$10.50–12.29' }),
    set: { skill_level: 'intermediate', cost_cents: 1259, cost_label: null, season_start: '2027-01-07', notes: '$12.59/session, High Rec level. Earlier games start at 8 PM. 18+. Book via Javelin app.' },
  },
  {
    slug: 'javelin-pakmen', source: `${JAVELIN}pakmen-courts`,
    was: game('Javelin Drop-In', FRI, '18:00', '21:00', { cost_cents: 1050, cost_label: '$10.50–12.29' }),
    set: { start_time: '20:00', end_time: '22:00', cost_cents: 1259, cost_label: null, season_start: '2027-01-08', notes: '$12.59/session, High Rec level, South Building. A second game starts at 10 PM. 18+. Book via Javelin app.' },
  },
  {
    slug: 'javelin-pakmen', source: `${JAVELIN}pakmen-courts`,
    was: game('Javelin Drop-In', SAT, '18:00', '21:00', { cost_cents: 1229 }),
    set: { end_time: '20:00', cost_cents: 1259, notes: '$12.59/session, High Rec level. Later games start at 8 PM and 10 PM. 18+. Book via Javelin app.' },
  },
  {
    slug: 'javelin-canoe-landing', source: `${JAVELIN}canoe-landing-community-recreation-centre`,
    was: game('Javelin Drop-In', FRI, '18:30', '21:30', { cost_cents: 1469 }),
    set: { start_time: '17:30', end_time: '19:30', cost_cents: 900, cost_label: '$9–10.89', season_start: '2027-01-08', notes: 'Intermediate $10.89, Recreational $9. A second game starts at 7:30 PM. Start times moved in January, so check the Javelin app. 18+.' },
  },
  {
    slug: 'tpasc-adult-drop-in', source: `${TPASC}drop-volleyball-adult-19`,
    was: game('TPASC Adult Drop-In', FRI, '19:15', '21:15'),
    set: { start_time: '20:00', end_time: '22:00', season_start: '2027-01-15', season_end: '2027-01-29' },
  },
  {
    slug: 'tpasc-adult-drop-in', source: `${TPASC}di-volleyball-60`,
    was: game('TPASC Older Adult Drop-In', SUN, '17:15', '19:15'),
    set: { start_time: '17:45', end_time: '19:45', season_start: '2027-01-10', season_end: '2027-01-31' },
  },
  {
    // The page lists one date only.
    slug: 'tpasc-adult-drop-in', source: `${TPASC}drop-volleyball-all-access-17`,
    was: game('TPASC All Access Drop-In', TUE, '15:15', '17:15', { recurring: true }),
    set: { day_of_week: null, specific_date: '2027-01-10', recurring: false, start_time: '20:30', end_time: '22:30' },
  },
  {
    // Closed until January 2; from January 16 this level moves to 5 PM (added below).
    slug: 'momentum-york-school', source: MOMENTUM,
    was: game('Momentum Drop-In', SAT, '15:00', '17:00', { skill_level: 'intermediate', cost_label: 'Drop-in fee' }),
    set: { cost_cents: 1298, cost_label: null, season_start: '2027-01-09', season_end: '2027-01-09' },
  },
  {
    slug: 'momentum-york-school', source: MOMENTUM,
    was: game('Momentum Drop-In', SAT, '17:00', '19:00', { skill_level: 'competitive', cost_label: 'Drop-in fee' }),
    set: { cost_cents: 1298, cost_label: null, season_start: '2027-01-09' },
  },
  // Separate entries, so each part still applies if another was already done by hand.
  {
    slug: 'tmu', source: TMU, was: game('Drop-In Scrimmages', MON, '20:00', '22:00'),
    set: { notes: 'Not confirmed by a public source. Check the TMU Recreation app before you go.' },
  },
  { slug: 'tmu', source: TMU, was: game('Drop-In Scrimmages', MON, '20:00', '22:00', { featured: true }), set: { featured: false } },
  { slug: 'tmu', source: TMU, was: game('Drop-In Scrimmages', MON, '20:00', '22:00'), set: { season_start: '2027-01-11' } },
]

const ADDS = [
  {
    slug: 'momentum-york-school', source: MOMENTUM,
    row: game('Momentum Drop-In', SAT, '17:00', '19:00', {
      recurring: true, skill_level: 'intermediate', featured: false, cost_type: 'paid', cost_cents: 1298, season_start: '2027-01-16',
      notes: 'Momentum Volleyball adult drop-in. Book a spot at momentumvolleyball.ca; sessions are non-refundable and non-transferable.',
      contact_link: 'https://momentumvolleyball.ca/adult-drop-in',
    }),
  },
]

const DELETES = [
  { slug: 'momentum-de-la-salle', was: game("Momentum Women's Drop-In", SAT, '16:30', '18:30'), source: MOMENTUM, why: 'Momentum lists drop-ins at The York School only' },
  { slug: 'momentum-de-la-salle', was: game('Momentum Drop-In', SAT, '18:30', '20:30'), source: MOMENTUM, why: 'Momentum lists drop-ins at The York School only' },
  { slug: 'momentum-de-la-salle', was: game('Momentum Drop-In', SUN, '20:00', '22:00'), source: MOMENTUM, why: 'Momentum lists drop-ins at The York School only' },
  { slug: 'toronto-volleyball-centre', was: game('Momentum Drop-In', TUE, '19:00', '21:00'), source: MOMENTUM, why: 'Momentum lists drop-ins at The York School only' },
  { slug: 'toronto-volleyball-centre', was: game('Momentum Drop-In', THU, '19:00', '21:00'), source: MOMENTUM, why: 'Momentum lists drop-ins at The York School only' },
  { slug: 'tpasc-adult-drop-in', was: game('UTSC Student Drop-In', WED, '20:00', '22:00'), source: `${TPASC}drop-volleyball-utsc`, why: 'the page says it is not open to the public' },
  { slug: 'javelin-eastdale', was: game('Javelin Drop-In', THU, '18:00', '20:00'), source: 'https://www.javelinsportsinc.com/volleyball/toronto', why: 'Javelin no longer lists Eastdale' },
]

const VENUES = [
  { slug: 'javelin-eastdale', source: 'https://www.javelinsportsinc.com/volleyball/toronto', was: { approved: true }, set: { approved: false } },
  { slug: 'tmu', source: TMU, was: { website: 'https://tmubold.ca/sports/mens-volleyball' }, set: { website: TMU } },
  { slug: 'momentum-york-school', source: MOMENTUM, was: { website: 'https://momentumvolleyball.ca' }, set: { website: 'https://momentumvolleyball.ca/adult-drop-in' } },
  { slug: 'toronto-volleyball-centre', source: 'https://www.momentumvolleyball.ca/adult-leagues', was: { website: 'https://momentumvolleyball.ca/adult-drop-in' }, set: { website: 'https://momentumvolleyball.ca/adult-leagues' } },
]

// Cast to text so dates and times compare as plain strings.
const { data: sessions, error: sErr } = await db.query(`SELECT s.id, v.slug, s.title, s.day_of_week, s.specific_date::text AS specific_date,
  left(s.start_time::text, 5) AS start_time, left(s.end_time::text, 5) AS end_time, s.recurring, s.skill_level, s.notes, s.featured,
  s.cost_cents, s.cost_label, s.season_start::text AS season_start, s.season_end::text AS season_end
  FROM game_sessions s JOIN venues v ON v.id = s.venue_id`)
if (sErr) { console.error('✗ sessions:', sErr.message); process.exit(1) }
const { data: venues, error: vErr } = await db.query('SELECT id, slug, website, approved FROM venues')
if (vErr) { console.error('✗ venues:', vErr.message); process.exit(1) }

const holds = (row, values) => Object.entries(values).every(([field, value]) => row[field] === value)
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const label = (slug, g) => `${slug} / ${g.title} ${DAYS[g.day_of_week]} ${g.start_time}-${g.end_time}${g.skill_level ? ` ${g.skill_level}` : ''}`
const change = (old, set) => Object.entries(set)
  .map(([field, value]) => field === 'notes' ? `notes: -> ${value}` : `${field}: ${old[field] ?? 'empty'} -> ${value ?? 'empty'}`)
  .join('\n      ')
const cite = f => `      ${f.source} (checked ${CHECKED})`

let skipped = 0
const skip = (name, reason) => { skipped++; console.log(`- SKIP ${name}: ${reason}`) }

const updates = []
console.log('Sessions to correct:')
for (const f of UPDATES) {
  const name = label(f.slug, f.was)
  const { notes, ...checked } = f.set
  const empty = Object.fromEntries(Object.keys(checked).filter(k => !(k in f.was)).map(k => [k, null]))
  const mine = sessions.filter(s => s.slug === f.slug)
  if (mine.some(s => holds(s, { ...f.was, ...f.set }))) { console.log(`= ${name}: already fixed`); continue }
  const match = mine.filter(s => holds(s, { ...empty, ...f.was }))
  if (match.length !== 1) { skip(name, `${match.length} rows hold the old values, expected 1`); continue }
  updates.push({ table: 'game_sessions', id: match[0].id, name, set: f.set })
  console.log(`~ ${name}\n      ${change(match[0], notes === undefined ? checked : f.set)}\n${cite(f)}`)
}

const adds = []
console.log('\nSessions to add:')
for (const f of ADDS) {
  const name = label(f.slug, f.row)
  const venue = venues.find(v => v.slug === f.slug)
  const { title, day_of_week, start_time, skill_level } = f.row
  if (!venue) skip(name, 'no such venue')
  else if (sessions.some(s => holds(s, { slug: f.slug, title, day_of_week, start_time, skill_level }))) console.log(`= ${name}: already there`)
  else {
    adds.push({ ...f.row, venue_id: venue.id })
    console.log(`+ ${name}, from ${f.row.season_start}\n${cite(f)}`)
  }
}

const deletes = []
console.log('\nSessions to delete:')
for (const f of DELETES) {
  const name = label(f.slug, f.was)
  const match = sessions.filter(s => s.slug === f.slug && holds(s, f.was))
  if (match.length > 1) skip(name, `${match.length} rows match, expected 1`)
  else if (!match.length) console.log(`= ${name}: not there (already deleted, or edited by hand)`)
  else {
    deletes.push({ id: match[0].id, name })
    console.log(`x ${name}\n      ${f.why}\n${cite(f)}`)
  }
}

console.log('\nVenues to correct:')
for (const f of VENUES) {
  const venue = venues.find(v => v.slug === f.slug)
  if (!venue) skip(f.slug, 'no such venue')
  else if (holds(venue, f.set)) console.log(`= ${f.slug}: already fixed`)
  else if (!holds(venue, f.was)) skip(f.slug, `expected ${Object.values(f.was)}, found ${Object.keys(f.was).map(k => venue[k])}`)
  else {
    updates.push({ table: 'venues', id: venue.id, name: f.slug, set: f.set })
    console.log(`~ ${f.slug}\n      ${change(venue, f.set)}\n${cite(f)}`)
  }
}

console.log(`\n${updates.length} to correct, ${adds.length} to add, ${deletes.length} to delete, ${skipped} skipped`)
if (dryRun) { console.log('Dry run — nothing written.'); process.exit(0) }

if (new Date().toISOString().slice(0, 10) > GOOD_UNTIL) {
  console.error(`✗ These findings are from ${CHECKED}. Check the organizer pages again and update this file first.`)
  process.exit(1)
}

// Deletes come last, so a failure part-way never leaves a venue emptier than planned.
let failed = 0
const report = (name, error) => { if (error) { console.error(`✗ ${name}:`, error.message); failed++ } }
for (const u of updates) report(u.name, (await db.update(u.table, u.set, 'id', u.id)).error)
if (adds.length) report('new sessions', (await db.insert('game_sessions', adds)).error)
if (failed) { console.error('Nothing deleted, because a step above failed. Fix that and re-run.'); process.exit(1) }
for (const d of deletes) report(d.name, (await db.query('DELETE FROM game_sessions WHERE id = $1', [d.id])).error)
if (failed) process.exit(1)
console.log('✓ Done. Run again with --dry-run: it should list nothing to change.')
