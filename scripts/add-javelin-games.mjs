// Adds the weekly Javelin games that were missing at Pakmen Courts and The
// Hangar (#22). Day, time, level and price were read from the organizer's page
// for each game on the CHECKED date; the link is next to each one.
//
// A slot that is already listed is left alone, so this is safe to re-run.
// Games that end at midnight are stored as 23:59, like the others on the site.
//
// Usage:
//   node scripts/add-javelin-games.mjs --dry-run (set DATABASE_URL)
//   node scripts/add-javelin-games.mjs (set DATABASE_URL)

import { getSeedClient } from './lib/seed-client.mjs'

const dryRun = process.argv.includes('--dry-run')
const db = getSeedClient('add-javelin-games.mjs')

const CHECKED = '2026-12-30'
// Organizers change their schedule every few weeks: old findings must not be written.
const GOOD_UNTIL = '2027-01-15'

const SITE = 'https://www.javelinsportsinc.com'
const PAKMEN = `${SITE}/game/pakmen-courts-`
const [SUN, TUE, WED] = [0, 2, 3]

// skill_level: Javelin's High Rec is `intermediate` here, as in the other rows.
// Recreational, or several levels at once, is `all`; the note names the level.
const GAMES = [
  { slug: 'javelin-pakmen', source: `${PAKMEN}sunday-recreational-drop-in`, day_of_week: SUN, start_time: '14:00', end_time: '17:00', skill_level: 'all', cost_cents: 1469, cost_label: null, notes: 'Recreational level, 3 hours, South Building. 18+. Book via Javelin app.' },
  { slug: 'javelin-pakmen', source: `${PAKMEN}sunday-intermediate-drop-in`, day_of_week: SUN, start_time: '21:00', end_time: '23:59', skill_level: 'intermediate', cost_cents: 1259, cost_label: null, notes: 'Intermediate level, double court, 3 hours. 18+. Book via Javelin app.' },
  { slug: 'javelin-pakmen', source: `${PAKMEN}tuesday-high-rec-drop-in`, day_of_week: TUE, start_time: '20:00', end_time: '22:00', skill_level: 'all', cost_cents: 1050, cost_label: '$10.50–12.59', notes: 'Recreational $10.50, High Rec and Intermediate $12.59. 18+. Book via Javelin app.' },
  { slug: 'javelin-pakmen', source: `${PAKMEN}tuesday-high-rec-drop-in`, day_of_week: TUE, start_time: '22:00', end_time: '23:59', skill_level: 'intermediate', cost_cents: 1259, cost_label: null, notes: 'High Rec level. 18+. Book via Javelin app.' },
  { slug: 'javelin-pakmen', source: `${PAKMEN}wednesday-high-rec-drop-in`, day_of_week: WED, start_time: '20:00', end_time: '22:00', skill_level: 'intermediate', cost_cents: 1259, cost_label: null, notes: 'High Rec level. 18+. Book via Javelin app.' },
  { slug: 'toronto-volleyball-centre', source: `${SITE}/venues/the-hangar`, day_of_week: TUE, start_time: '21:00', end_time: '23:00', skill_level: 'intermediate', cost_cents: 1439, cost_label: null, notes: 'High Rec level, at The Hangar. 18+. Book via Javelin app.' },
]

const { data: venues, error: vErr } = await db.query('SELECT id, slug FROM venues')
if (vErr) { console.error('✗ venues:', vErr.message); process.exit(1) }
const { data: sessions, error: sErr } = await db.query('SELECT venue_id, title, day_of_week, left(start_time::text, 5) AS start_time FROM game_sessions')
if (sErr) { console.error('✗ sessions:', sErr.message); process.exit(1) }

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TITLE = 'Javelin Drop-In'

const adds = []
for (const { slug, source, ...game } of GAMES) {
  const name = `${slug} / ${TITLE} ${DAYS[game.day_of_week]} ${game.start_time}-${game.end_time}`
  const venue = venues.find(v => v.slug === slug)
  if (!venue) console.log(`- SKIP ${name}: no such venue`)
  else if (sessions.some(s => s.venue_id === venue.id && s.title === TITLE && s.day_of_week === game.day_of_week && s.start_time === game.start_time)) {
    console.log(`= ${name}: already there`)
  } else {
    adds.push({ venue_id: venue.id, title: TITLE, recurring: true, featured: false, cost_type: 'paid', contact_link: source, ...game })
    console.log(`+ ${name} ${game.skill_level} ${game.cost_label ?? `$${game.cost_cents / 100}`}\n      ${game.notes}\n      ${source} (checked ${CHECKED})`)
  }
}
console.log(`\n${adds.length} of ${GAMES.length} to add`)
if (dryRun) { console.log('Dry run — nothing written.'); process.exit(0) }

if (new Date().toISOString().slice(0, 10) > GOOD_UNTIL) {
  console.error(`✗ These findings are from ${CHECKED}. Check the organizer pages again and update this file first.`)
  process.exit(1)
}

const { error } = await db.insert('game_sessions', adds)
if (error) { console.error('✗ sessions:', error.message); process.exit(1) }
console.log(`✓ ${adds.length} added`)
