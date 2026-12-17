import { describe, expect, it } from 'vitest'
import type { GameSession, Venue } from '@/types'
import { buildVenueSummary, getNearestVenues } from './venue-content'

const venue = (overrides: Partial<Venue> = {}): Venue => ({
  id: 'origin', name: 'Adam Beck Community Centre', type: 'indoor', address: '10 Claremore Ave',
  lat: 43.7, lng: -79.3, slug: 'adam-beck', approved: true, city: 'Toronto', ...overrides,
})

const session = (overrides: Partial<GameSession> = {}): GameSession => ({
  id: 'session-1', venue_id: 'origin', title: 'Drop-in volleyball', day_of_week: 1,
  start_time: '18:00', end_time: '20:00', recurring: true, skill_level: 'all', featured: false,
  cost_type: 'free', ...overrides,
})

describe('buildVenueSummary', () => {
  it('summarizes only the venue and recurring session facts provided', () => {
    const summary = buildVenueSummary(venue({ website: 'https://example.org' }), [
      session(),
      session({ id: 'session-2', day_of_week: 3, start_time: '19:00', end_time: '21:00', skill_level: 'intermediate' }),
    ])

    expect(summary).toContain('indoor volleyball venue at 10 Claremore Ave, Toronto')
    expect(summary).toContain('2 recurring sessions listed each week')
    expect(summary).toContain('Monday at 6:00 PM–8:00 PM')
    expect(summary).toContain('Wednesday at 7:00 PM–9:00 PM')
    expect(summary).toContain('all levels and intermediate')
    expect(summary).toContain('All listed sessions are free')
    expect(summary).toContain('organiser link is available')
  })

  it('omits unsupported schedule, cost, skill, and organiser claims', () => {
    const summary = buildVenueSummary(venue({ address: '', city: '' }), [
      session({ recurring: false, day_of_week: undefined, cost_type: 'unknown', skill_level: undefined as never, contact_link: undefined }),
    ])

    expect(summary).not.toContain('at ,')
    expect(summary).not.toContain('sessions listed each week')
    expect(summary).not.toContain('listed for')
    expect(summary).not.toContain('cost')
    expect(summary).not.toContain('skill level')
    expect(summary).not.toContain('organiser link')
  })
})

describe('getNearestVenues', () => {
  it('returns the closest approved venues by distance and excludes the origin', () => {
    const candidates = [
      venue({ id: 'far', name: 'Far', slug: 'far', lat: 43.8, lng: -79.3 }),
      venue({ id: 'near', name: 'Near', slug: 'near', lat: 43.701, lng: -79.3 }),
      venue({ id: 'unapproved', name: 'Unapproved', slug: 'unapproved', lat: 43.7001, lng: -79.3, approved: false }),
      venue({ id: 'nearer', name: 'Nearer', slug: 'nearer', lat: 43.7005, lng: -79.3 }),
      venue(),
    ]

    expect(getNearestVenues(venue(), candidates).map(item => item.id)).toEqual(['nearer', 'near', 'far'])
  })
})
