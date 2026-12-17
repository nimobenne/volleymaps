import { describe, expect, it, vi } from 'vitest'
import type { GameSession } from '@/types'
import { formatVenueDate, splitVenueSessions, venueSessionState, venueSessionStartDate } from './venue-sessions'

vi.mock('server-only', () => ({}))

const session = (overrides: Partial<GameSession> = {}): GameSession => ({
  id: 'session-1', venue_id: 'venue-1', title: 'Volleyball', day_of_week: 5,
  start_time: '18:00', end_time: '20:00', recurring: true, skill_level: 'all', featured: false,
  ...overrides,
})

describe('splitVenueSessions', () => {
  const today = '2026-12-17'

  it('keeps season boundaries current on the start and end dates', () => {
    const split = splitVenueSessions([
      session({ id: 'starts-today', season_start: today }),
      session({ id: 'ends-today', season_end: today }),
    ], today)

    expect(split.current.map(item => item.id)).toEqual(['starts-today', 'ends-today'])
    expect(split.upcoming).toEqual([])
    expect(split.ended).toEqual([])
  })

  it('splits future seasons, future one-offs, ended seasons and past one-offs', () => {
    const split = splitVenueSessions([
      session({ id: 'future-season', season_start: '2027-01-04' }),
      session({ id: 'future-one-off', recurring: false, day_of_week: undefined, specific_date: '2026-12-20' }),
      session({ id: 'ended-season', season_end: '2026-12-16' }),
      session({ id: 'past-one-off', recurring: false, day_of_week: undefined, specific_date: '2026-12-16' }),
    ], today)

    expect(split.upcoming.map(item => item.id)).toEqual(['future-season', 'future-one-off'])
    expect(split.ended.map(item => item.id)).toEqual(['ended-season', 'past-one-off'])
    expect(venueSessionState(split)).toBe('upcoming')
  })

  it('uses Toronto calendar dates even when UTC has crossed midnight', () => {
    const torontoToday = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date('2026-12-18T02:00:00Z'))

    expect(torontoToday).toBe('2026-12-17')
    expect(splitVenueSessions([session({ season_start: '2026-12-18' })], torontoToday).upcoming).toHaveLength(1)
  })

  it('uses an upcoming one-off date and formats month and day without a timezone shift', () => {
    const oneOff = session({ recurring: false, day_of_week: undefined, specific_date: '2027-01-04' })
    expect(venueSessionStartDate(oneOff)).toBe('2027-01-04')
    expect(formatVenueDate('2027-01-04')).toBe('Jan 4')
  })
})
