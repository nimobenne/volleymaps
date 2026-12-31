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

export function getTodaysSessions(sessions: GameSession[]): GameSession[] {
  return sessions.filter(isToday).sort((a, b) => a.start_time.localeCompare(b.start_time))
}

export function getAllSessionsSorted(sessions: GameSession[]): {
  today: GameSession[]
  upcoming: GameSession[]
} {
  const { dayOfWeek } = getTorontoNow()

  // Finished games sink below the ones you can still make; order within each
  // group stays chronological.
  const today = sessions
    .filter(isToday)
    .sort((a, b) => {
      const endedA = hasEnded(a), endedB = hasEnded(b)
      if (endedA !== endedB) return endedA ? 1 : -1
      return a.start_time.localeCompare(b.start_time)
    })

  const upcoming = sessions
    .filter(s => !isToday(s))
    .sort((a, b) => {
      if (a.day_of_week == null && b.day_of_week == null) return a.start_time.localeCompare(b.start_time)
      if (a.day_of_week == null) return 1
      if (b.day_of_week == null) return -1
      const daysA = ((a.day_of_week - dayOfWeek + 7) % 7) || 7
      const daysB = ((b.day_of_week - dayOfWeek + 7) % 7) || 7
      if (daysA !== daysB) return daysA - daysB
      return a.start_time.localeCompare(b.start_time)
    })

  return { today, upcoming }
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

/** The map card's "next game" block: the earliest date still to come, up to two games. */
export function getNextGames(sessions: GameSession[]): { date: string | null; games: GameSession[] } {
  const { dateStr } = getTorontoNow()
  // Noon Toronto tomorrow: where to look once today's game is over.
  const tomorrow = new Date(`${dateStr}T17:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)

  const dated = sessions.flatMap(session => {
    let date = nextOccurrence(session)?.date
    if (date === dateStr && hasEnded(session)) date = nextOccurrence(session, tomorrow)?.date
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
