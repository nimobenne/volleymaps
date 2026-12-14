import { describe, it, expect } from 'vitest'
import { nextOccurrence, torontoOffset } from './schedule'
import type { GameSession } from '@/types'

const s = (over: Partial<GameSession> = {}): GameSession => ({
  id: 's', venue_id: 'v', title: 'Drop-in', start_time: '19:00', end_time: '21:00',
  recurring: true, day_of_week: 3, skill_level: 'all', featured: false, ...over,
})

// 2026-12-14 15:00 UTC = 10:00 EST, a Monday.
const MON = new Date('2026-12-14T15:00:00Z')

describe('torontoOffset', () => {
  it('knows standard and daylight time', () => {
    expect(torontoOffset('2026-12-14')).toBe('-05:00')
    expect(torontoOffset('2026-07-14')).toBe('-04:00')
  })
})

describe('nextOccurrence', () => {
  it('finds the next weekday for a recurring session', () => {
    expect(nextOccurrence(s({ day_of_week: 3 }), MON)).toEqual({
      date: '2026-12-16', start: '2026-12-16T19:00:00-05:00', end: '2026-12-16T21:00:00-05:00',
    })
  })

  it('uses today when the session is on today', () => {
    expect(nextOccurrence(s({ day_of_week: 1 }), MON)?.date).toBe('2026-12-14')
  })

  it('returns a one-off on its date and drops it once past', () => {
    const oneOff = { recurring: false, day_of_week: undefined }
    expect(nextOccurrence(s({ ...oneOff, specific_date: '2026-12-20' }), MON)?.date).toBe('2026-12-20')
    expect(nextOccurrence(s({ ...oneOff, specific_date: '2026-12-01' }), MON)).toBeNull()
  })

  it('respects the season window', () => {
    expect(nextOccurrence(s({ day_of_week: 3, season_end: '2026-12-15' }), MON)).toBeNull()
    expect(nextOccurrence(s({ day_of_week: 3, season_start: '2027-01-04' }), MON)?.date).toBe('2027-01-06')
  })
})
