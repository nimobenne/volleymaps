import { describe, it, expect, afterEach, vi } from 'vitest'
import {
  isToday,
  getTodaysSessions,
  getAllSessionsSorted,
  isLiveNow,
  isStartingSoon,
  formatTime,
  hasEnded,
  minutesUntilStart,
  formatStartsIn,
  getNextGames,
  ageLimit,
} from './sessions'
import type { GameSession, Venue } from '@/types'
import { buildCalendarUrls } from './calendar'

function makeSession(overrides: Partial<GameSession> = {}): GameSession {
  return {
    id: 'id',
    venue_id: 'venue',
    title: 'Session',
    day_of_week: null,
    specific_date: null,
    start_time: '18:00',
    end_time: '20:00',
    recurring: false,
    skill_level: 'all',
    notes: null,
    contact_link: null,
    featured: false,
    cost_type: 'free',
    cost_cents: null,
    cost_label: null,
    ...overrides,
  } as GameSession
}

// Freeze "now" at a known Toronto local instant so day-of-week/date/time math
// is deterministic instead of depending on when the test happens to run.
function setTorontoNow(isoUtc: string) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(isoUtc))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('isToday', () => {
  it('matches a specific_date session on that exact date', () => {
    // 2026-07-20 16:00 UTC = 12:00 EDT (Toronto, UTC-4 in July)
    setTorontoNow('2026-07-20T16:00:00Z')
    expect(isToday(makeSession({ specific_date: '2026-07-20' }))).toBe(true)
    expect(isToday(makeSession({ specific_date: '2026-07-21' }))).toBe(false)
  })

  it('matches a recurring session by Toronto day-of-week, not UTC day', () => {
    // 2026-07-20T02:30Z is Sun 22:30 EDT locally — still Sunday in Toronto,
    // even though UTC has already rolled over to Monday.
    setTorontoNow('2026-07-20T02:30:00Z')
    expect(isToday(makeSession({ recurring: true, day_of_week: 0 }))).toBe(true)
    expect(isToday(makeSession({ recurring: true, day_of_week: 1 }))).toBe(false)
  })

  it('is false for a session with neither specific_date nor recurring', () => {
    setTorontoNow('2026-07-20T16:00:00Z')
    expect(isToday(makeSession())).toBe(false)
  })
})

describe('getTodaysSessions', () => {
  it('filters to today and sorts by start_time', () => {
    setTorontoNow('2026-07-20T16:00:00Z') // Monday-ish local, day_of_week 1
    const sessions = [
      makeSession({ id: 'a', recurring: true, day_of_week: 1, start_time: '20:00' }),
      makeSession({ id: 'b', recurring: true, day_of_week: 1, start_time: '09:00' }),
      makeSession({ id: 'c', recurring: true, day_of_week: 2, start_time: '08:00' }),
    ]
    const result = getTodaysSessions(sessions)
    expect(result.map(s => s.id)).toEqual(['b', 'a'])
  })
})

describe('getAllSessionsSorted', () => {
  it('buckets today vs upcoming and orders upcoming by nearest day-of-week', () => {
    setTorontoNow('2026-07-20T16:00:00Z') // local day_of_week === 1
    const sessions = [
      makeSession({ id: 'today', recurring: true, day_of_week: 1, start_time: '19:00' }),
      makeSession({ id: 'in-2-days', recurring: true, day_of_week: 3, start_time: '19:00' }),
      makeSession({ id: 'in-1-day', recurring: true, day_of_week: 2, start_time: '19:00' }),
      makeSession({ id: 'one-off', specific_date: undefined, recurring: false, day_of_week: undefined, start_time: '10:00' }),
    ]
    const { today, upcoming } = getAllSessionsSorted(sessions)
    expect(today.map(s => s.id)).toEqual(['today'])
    expect(upcoming.map(s => s.id)).toEqual(['in-1-day', 'in-2-days', 'one-off'])
  })
  it('orders dated games by date with the weekly ones, and holds back those a week or more away', () => {
    setTorontoNow('2026-12-30T23:30:00Z') // Wednesday 18:30 EST
    const weekly = (id: string, day_of_week: number, o: Partial<GameSession> = {}) => makeSession({ id, recurring: true, day_of_week, ...o })
    const dated = (id: string, specific_date: string) => makeSession({ id, specific_date })
    const { today, upcoming, later } = getAllSessionsSorted([
      makeSession({ id: 'undated' }),
      weekly('sat', 6),
      dated('far', '2027-01-20'),
      dated('thu', '2026-12-31'),
      dated('next-wed', '2027-01-06'),
      dated('tue', '2027-01-05'),
      dated('tonight', '2026-12-30'),
      dated('over', '2026-12-29'),
      weekly('season-over', 5, { season_end: '2026-12-31' }),
    ])
    expect(today.map(s => s.id)).toEqual(['tonight'])
    expect(upcoming.map(s => s.id)).toEqual(['thu', 'sat', 'tue', 'undated'])
    expect(later.map(s => s.id)).toEqual(['next-wed', 'far'])
  })
})

describe('isLiveNow / isStartingSoon', () => {
  it('isLiveNow is true only within [start_time, end_time] on today', () => {
    // 2026-07-20T23:00Z = 19:00 EDT
    setTorontoNow('2026-07-20T23:00:00Z')
    const session = makeSession({ recurring: true, day_of_week: 1, start_time: '18:00', end_time: '20:00' })
    expect(isLiveNow(session)).toBe(true)
    expect(isLiveNow(makeSession({ recurring: true, day_of_week: 1, start_time: '20:30', end_time: '22:00' }))).toBe(false)
  })

  it('isStartingSoon is true only within the threshold before start_time', () => {
    // 2026-07-20T22:45Z = 18:45 EDT
    setTorontoNow('2026-07-20T22:45:00Z')
    const soon = makeSession({ recurring: true, day_of_week: 1, start_time: '19:00', end_time: '21:00' })
    expect(isStartingSoon(soon, 30)).toBe(true)
    expect(isStartingSoon(soon, 10)).toBe(false)
    const alreadyStarted = makeSession({ recurring: true, day_of_week: 1, start_time: '18:00', end_time: '21:00' })
    expect(isStartingSoon(alreadyStarted)).toBe(false)
  })
})

describe('formatTime', () => {
  it('formats 24h HH:MM into 12h with AM/PM', () => {
    expect(formatTime('00:00')).toBe('12:00 AM')
    expect(formatTime('09:05')).toBe('9:05 AM')
    expect(formatTime('12:00')).toBe('12:00 PM')
    expect(formatTime('18:30')).toBe('6:30 PM')
    expect(formatTime('23:59')).toBe('11:59 PM')
  })
})

describe('hasEnded', () => {
  it('is true only for today sessions whose end time has passed', () => {
    // 2026-07-20 18:30 UTC = 14:30 EDT, a Monday
    setTorontoNow('2026-07-20T18:30:00Z')
    expect(hasEnded(makeSession({ specific_date: '2026-07-20', start_time: '12:00', end_time: '13:30' }))).toBe(true)
    expect(hasEnded(makeSession({ specific_date: '2026-07-20', start_time: '14:00', end_time: '16:00' }))).toBe(false)
    expect(hasEnded(makeSession({ specific_date: '2026-07-21', start_time: '12:00', end_time: '13:30' }))).toBe(false)
  })

  it('sorts ended sessions after ones still to come', () => {
    setTorontoNow('2026-07-20T18:30:00Z')
    const early = makeSession({ id: 'early', recurring: true, day_of_week: 1, start_time: '12:00', end_time: '13:30' })
    const late = makeSession({ id: 'late', recurring: true, day_of_week: 1, start_time: '19:00', end_time: '21:00' })
    expect(getAllSessionsSorted([early, late]).today.map(s => s.id)).toEqual(['late', 'early'])
  })
})

describe('minutesUntilStart / formatStartsIn', () => {
  it('counts down to a later-today start and formats it', () => {
    setTorontoNow('2026-07-20T18:30:00Z') // 14:30 EDT
    expect(minutesUntilStart(makeSession({ specific_date: '2026-07-20', start_time: '15:10' }))).toBe(40)
    expect(minutesUntilStart(makeSession({ specific_date: '2026-07-20', start_time: '14:00' }))).toBeNull()
    expect(formatStartsIn(40)).toBe('in 40 min')
    expect(formatStartsIn(135)).toBe('in 2h 15m')
    expect(formatStartsIn(120)).toBe('in 2h')
  })
})

describe('getNextGames', () => {
  // 2026-12-30 23:30 UTC = Wednesday 18:30 EST
  const now = '2026-12-30T23:30:00Z'
  const weekly = (o: Partial<GameSession>) => makeSession({ recurring: true, day_of_week: 3, start_time: '12:00', end_time: '14:00', ...o })
  const next = (...sessions: GameSession[]) => {
    setTorontoNow(now)
    const { date, games } = getNextGames(sessions)
    return [date, ...games.map(s => s.id)]
  }

  it('brings a weekly game that ended today back next week', () => {
    expect(next(weekly({ id: 'w' }))).toEqual(['2027-01-06', 'w'])
  })

  it('picks the earliest date, so a one-off beats a later weekly game', () => {
    const oneOff = makeSession({ id: 'one-off', specific_date: '2027-01-02' })
    expect(next(weekly({ id: 'w' }), weekly({ id: 'tue', day_of_week: 2 }), oneOff)).toEqual(['2027-01-02', 'one-off'])
  })

  it('waits for the season to start, even on the game weekday', () => {
    const planned = weekly({ id: 'planned', start_time: '20:00', end_time: '22:00', season_start: '2027-01-11' })
    expect(next(planned)).toEqual(['2027-01-13', 'planned'])
    expect(getAllSessionsSorted([planned]).today).toEqual([])
  })

  it('has nothing once the season or the one-off is over', () => {
    expect(next(weekly({ season_end: '2026-12-30' }), makeSession({ specific_date: '2026-12-30', start_time: '12:00', end_time: '14:00' }))).toEqual([null])
  })
})

describe('buildCalendarUrls', () => {
  it('starts a not-yet-open weekly game inside its season', () => {
    setTorontoNow('2026-12-30T23:30:00Z')
    const s = makeSession({ recurring: true, day_of_week: 3, season_start: '2027-01-13' })
    expect(buildCalendarUrls(s, { address: 'x' } as Venue).icsUri).toContain('20270113T180000')
  })
})

describe('ageLimit', () => {
  it('reads an upper age or a minimum above 19', () => {
    expect(ageLimit('City of Toronto drop-in. Ages 17 to 24. First come, first served.')).toBe('Ages 17 to 24')
    expect(ageLimit('City of Toronto drop-in. 25+. First come, first served.')).toBe('Ages 25+')
    expect(ageLimit('Seniors 60+ drop-in. Call to confirm fee.')).toBe('Ages 60+')
  })

  it('says nothing for a plain adult game', () => {
    expect(ageLimit('City of Toronto drop-in. 19+. Adults (19+) pay the city drop-in fee at the front desk.')).toBeNull()
    expect(ageLimit('All Access membership or drop-in fee. 17+. Phone to confirm.')).toBeNull()
    expect(ageLimit('$25+ per team.')).toBeNull()
    expect(ageLimit(null)).toBeNull()
  })
})
