import { describe, it, expect, afterEach, vi } from 'vitest'
import { buildCalendarUrls } from './calendar'
import type { GameSession, Venue } from '@/types'

const venue = { address: '1 Main St', city: 'Toronto' } as Venue

// Wednesdays 18:00-20:00 unless overridden. The database gives times with seconds.
const game = (over: Partial<GameSession> = {}): GameSession => ({
  id: 's', venue_id: 'v', title: 'Drop-in', start_time: '18:00:00', end_time: '20:00:00',
  recurring: true, day_of_week: 3, skill_level: 'all', featured: false, ...over,
})

/** What both calendar options say: first start, first end and repeat rule. */
function links(over: Partial<GameSession>, nowUtc: string) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(nowUtc))
  const urls = buildCalendarUrls(game(over), venue)
  if (!urls) return null
  const google = new URL(urls.googleUrl).searchParams
  const ics = decodeURIComponent(urls.icsUri)
  const line = (name: string) => ics.match(new RegExp(`^${name}[^:\r\n]*:(.*)$`, 'm'))?.[1] ?? null
  const rule = line('RRULE')
  expect(google.get('dates')).toBe(`${line('DTSTART')}/${line('DTEND')}`)
  expect(google.get('ctz')).toBe('America/Toronto')
  expect(google.get('recur')).toBe(rule && `RRULE:${rule}`)
  return { start: line('DTSTART'), rule }
}

afterEach(() => {
  vi.useRealTimers()
})

// 2026-12-30 is a Wednesday; Toronto is UTC-5.
const NOON = '2026-12-30T17:00:00Z'
const NIGHT = '2026-12-31T02:00:00Z' // still Wednesday, 21:00

describe('buildCalendarUrls', () => {
  it('starts today for a game later today, repeating with no end when there are no season dates', () => {
    expect(links({}, NOON)).toEqual({ start: '20261230T180000', rule: 'FREQ=WEEKLY;BYDAY=WE' })
  })

  it('starts today while the game is still on', () => {
    expect(links({}, '2026-12-31T00:00:00Z')?.start).toBe('20261230T180000')
  })

  it('starts next week once today\'s game is over', () => {
    expect(links({}, NIGHT)?.start).toBe('20270106T180000')
  })

  it('starts with the first game of a season still to come', () => {
    expect(links({ season_start: '2027-01-13' }, NOON)?.start).toBe('20270113T180000')
  })

  it('stops after the last game of the season, with the end in UTC', () => {
    expect(links({ season_end: '2027-01-20' }, NOON)).toEqual({
      start: '20261230T180000', rule: 'FREQ=WEEKLY;BYDAY=WE;UNTIL=20270121T045959Z',
    })
    // Daylight time.
    expect(links({ season_end: '2027-06-30' }, NOON)?.rule).toBe('FREQ=WEEKLY;BYDAY=WE;UNTIL=20270701T035959Z')
  })

  it('offers nothing once no game is left', () => {
    expect(links({ season_end: '2026-12-30' }, NIGHT)).toBeNull()
    expect(links({ recurring: false, day_of_week: undefined, specific_date: '2026-12-30' }, NIGHT)).toBeNull()
    expect(links({ recurring: false, day_of_week: undefined }, NOON)).toBeNull()
  })

  it('does not repeat a game with one fixed date', () => {
    expect(links({ recurring: false, day_of_week: undefined, specific_date: '2027-01-10' }, NOON))
      .toEqual({ start: '20270110T180000', rule: null })
  })
})
