import type { GameSession } from '@/types'

// Next calendar occurrence of a session, as ISO 8601 strings with the Toronto
// UTC offset for that date (so DST is right). Used for schema.org Event data:
// Google only shows event rich results when an event has a concrete startDate.

const TZ = 'America/Toronto'

function torontoDate(now: Date): { ymd: string; dow: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
  }).formatToParts(now)
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { ymd: `${get('year')}-${get('month')}-${get('day')}`, dow }
}

/** "-05:00" / "-04:00": Toronto's offset on a given YYYY-MM-DD (read at local noon). */
export function torontoOffset(ymd: string): string {
  const noonUtc = new Date(`${ymd}T17:00:00Z`)
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(noonUtc)
    .find(p => p.type === 'timeZoneName')?.value ?? 'GMT-05:00'
  const m = name.match(/GMT([+-]\d{2}):?(\d{2})?/)
  return m ? `${m[1]}:${m[2] ?? '00'}` : '-05:00'
}

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function nextOccurrence(session: GameSession, now = new Date()): { start: string; end: string; date: string } | null {
  const { ymd: today, dow } = torontoDate(now)
  let date: string
  if (!session.recurring && session.specific_date) {
    if (session.specific_date < today) return null
    date = session.specific_date
  } else if (session.day_of_week != null) {
    date = addDays(today, (session.day_of_week - dow + 7) % 7)
  } else {
    return null
  }
  if (session.season_start && date < session.season_start) {
    // Roll forward to the first matching weekday on/after the season start.
    const startDow = new Date(`${session.season_start}T12:00:00Z`).getUTCDay()
    date = addDays(session.season_start, ((session.day_of_week ?? startDow) - startDow + 7) % 7)
  }
  if (session.season_end && date > session.season_end) return null
  const off = torontoOffset(date)
  return {
    date,
    start: `${date}T${session.start_time.slice(0, 5)}:00${off}`,
    end: `${date}T${session.end_time.slice(0, 5)}:00${off}`,
  }
}
