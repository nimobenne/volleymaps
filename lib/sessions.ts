import { GameSession } from '@/types'
import { nextOccurrence } from './schedule'

const TZ = 'America/Toronto'

function getTorontoNow(): { minutes: number; dayOfWeek: number; dateStr: string } {
  const now = new Date()
  // Parse Toronto local time using Intl
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    hour: '2-digit', minute: '2-digit', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short',
  }).formatToParts(now)

  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '0'
  const h = parseInt(get('hour'), 10)
  const m = parseInt(get('minute'), 10)
  // Reconstruct YYYY-MM-DD
  const dateStr = `${get('year')}-${get('month')}-${get('day')}`
  // Get day index Sun=0..Sat=6 from a Date built in Toronto local time
  const dayOfWeek = new Date(
    now.toLocaleString('en-US', { timeZone: TZ })
  ).getDay()

  return { minutes: h * 60 + m, dayOfWeek, dateStr }
}

export function isToday(session: GameSession): boolean {
  const { dayOfWeek, dateStr } = getTorontoNow()
  if (session.specific_date) return session.specific_date === dateStr
  if (session.season_start && session.season_start > dateStr) return false
  if (session.season_end && session.season_end < dateStr) return false
  if (session.recurring && session.day_of_week != null) return session.day_of_week === dayOfWeek
  return false
}

/** Weekly: a Saturday or Sunday game. Dated: only on the coming (or current) weekend. */
export function isWeekend(session: GameSession): boolean {
  const date = session.specific_date
  const day = date ? new Date(`${date}T12:00:00Z`).getUTCDay() : session.day_of_week
  if (day !== 0 && day !== 6) return false
  if (!date) return true
  const { dayOfWeek, dateStr } = getTorontoNow()
  const sunday = new Date(`${dateStr}T12:00:00Z`)
  sunday.setUTCDate(sunday.getUTCDate() + (7 - dayOfWeek) % 7)
  return date >= dateStr && date <= sunday.toISOString().slice(0, 10)
}

export function getTodaysSessions(sessions: GameSession[]): GameSession[] {
  return sessions.filter(isToday).sort((a, b) => a.start_time.localeCompare(b.start_time))
}

export function getAllSessionsSorted(sessions: GameSession[]): {
  today: GameSession[]
  /** The six days after today, by date; games with no day or date come last. */
  upcoming: GameSession[]
  /** A week or more away, where a weekday name alone would point at the wrong week. */
  later: GameSession[]
} {
  const { dateStr } = getTorontoNow()
  const weekAhead = new Date(`${dateStr}T12:00:00Z`)
  weekAhead.setUTCDate(weekAhead.getUTCDate() + 7)
  const laterFrom = weekAhead.toISOString().slice(0, 10)

  // Finished games sink below the ones you can still make; order within each
  // group stays chronological.
  const today = sessions
    .filter(isToday)
    .sort((a, b) => {
      const endedA = hasEnded(a), endedB = hasEnded(b)
      if (endedA !== endedB) return endedA ? 1 : -1
      return a.start_time.localeCompare(b.start_time)
    })

  // A dated or weekly game with nothing left to play (past date, season over) is
  // dropped. An empty date means "no day or date", and sorts last.
  const ahead = sessions
    .filter(s => !isToday(s))
    .flatMap(session => {
      if (!session.specific_date && session.day_of_week == null) return [{ session, date: '' }]
      const date = session.specific_date ?? nextOccurrence(session)?.date
      return date && date > dateStr ? [{ session, date }] : []
    })
    .sort((a, b) =>
      (a.date || '9999').localeCompare(b.date || '9999') || a.session.start_time.localeCompare(b.session.start_time))

  return {
    today,
    upcoming: ahead.filter(a => a.date < laterFrom).map(a => a.session),
    later: ahead.filter(a => a.date >= laterFrom).map(a => a.session),
  }
}

export function isLiveNow(session: GameSession): boolean {
  if (!isToday(session)) return false
  const { minutes } = getTorontoNow()
  return minutes >= timeToMinutes(session.start_time) && minutes <= timeToMinutes(session.end_time)
}

export function isStartingSoon(session: GameSession, thresholdMinutes = 30): boolean {
  if (!isToday(session)) return false
  const { minutes } = getTorontoNow()
  const diff = timeToMinutes(session.start_time) - minutes
  return diff > 0 && diff <= thresholdMinutes
}

/** Today's session whose end time has already passed (Toronto time). */
export function hasEnded(session: GameSession): boolean {
  if (!isToday(session)) return false
  const { minutes } = getTorontoNow()
  return minutes > timeToMinutes(session.end_time)
}

/** Minutes until a today-session starts; null if not today or already started. */
export function minutesUntilStart(session: GameSession): number | null {
  if (!isToday(session)) return null
  const { minutes } = getTorontoNow()
  const diff = timeToMinutes(session.start_time) - minutes
  return diff > 0 ? diff : null
}

/** "in 40 min" / "in 2h 15m": short countdown for a session starting later today. */
export function formatStartsIn(mins: number): string {
  if (mins < 60) return `in ${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `in ${h}h` : `in ${h}h ${m}m`
}

export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 || 12
  return `${hour}:${m.toString().padStart(2, '0')} ${period}`
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** The next game still to be played: today's until it ends, then the one after. Null when none is left. */
export function nextUnfinished(session: GameSession): ReturnType<typeof nextOccurrence> {
  if (!hasEnded(session)) return nextOccurrence(session)
  // Noon Toronto tomorrow.
  const tomorrow = new Date(`${getTorontoNow().dateStr}T17:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  return nextOccurrence(session, tomorrow)
}

/** The map card's "next game" block: the earliest date still to come, up to two games. */
export function getNextGames(sessions: GameSession[]): { date: string | null; games: GameSession[] } {
  const dated = sessions.flatMap(session => {
    const date = nextUnfinished(session)?.date
    return date ? [{ session, date }] : []
  }).sort((a, b) => a.date.localeCompare(b.date) || a.session.start_time.localeCompare(b.session.start_time))

  if (dated.length === 0) {
    // A one-off with no date at all still gets listed, undated.
    return { date: null, games: sessions.filter(s => !s.specific_date && s.day_of_week == null).slice(0, 1) }
  }
  const { date } = dated[0]
  return { date, games: dated.filter(d => d.date === date).slice(0, 2).map(d => d.session) }
}

// Who a game is limited to, read from the wording the city sync and the TPASC
// rows already store. A plain adult game (16+ to 19+) has none.
export function ageLimit(notes: string | null | undefined): string | null {
  const range = notes?.match(/\bAges (\d+) to (\d+)\b/)
  if (range) return `Ages ${range[1]} to ${range[2]}`
  const min = Number(notes?.match(/(?:City of Toronto drop-in\.|\bSeniors) (\d+)\+/)?.[1])
  return min > 19 ? `Ages ${min}+` : null
}
