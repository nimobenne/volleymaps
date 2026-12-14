import { beforeEach, describe, expect, it, vi } from 'vitest'

const { dbResult, calls } = vi.hoisted(() => ({ dbResult: vi.fn(), calls: [] as { text: string; values: unknown[] }[] }))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/db', () => ({
  dbResult: (text: string, values: unknown[] = []) => {
    calls.push({ text, values })
    return dbResult(text, values)
  },
}))

beforeEach(() => {
  vi.resetModules()
  calls.length = 0
  dbResult.mockReset()
    .mockResolvedValueOnce({ data: [{ sessions: '4', game_views: '8', contact_clicks: '2' }], error: null })
    .mockResolvedValueOnce({ data: [{ day: '2026-12-01', sessions: '2', game_views: '3', contact_clicks: '1' }], error: null })
    .mockResolvedValueOnce({ data: [{ venue_name: 'Court', title: 'Open play', featured: true, views: '5', contact_clicks: '2', directions_clicks: '1' }], error: null })
    .mockResolvedValueOnce({ data: [{ channel: 'google', sessions: '3' }], error: null })
    .mockResolvedValueOnce({ data: [{ path: '/', views: '4' }], error: null })
})

describe('getListingStats', () => {
  it('returns typed stats groups and filters admin paths in each query', async () => {
    const { getListingStats } = await import('./stats')
    const stats = await getListingStats(30)

    expect(stats).toEqual({
      days: 30,
      totals: { sessions: 4, gameViews: 8, contactClicks: 2, contactRate: 25 },
      daily: [{ day: '2026-12-01', sessions: 2, gameViews: 3, contactClicks: 1 }],
      games: [{ venueName: 'Court', title: 'Open play', featured: true, views: 5, contactClicks: 2, directionsClicks: 1 }],
      channels: [{ channel: 'google', sessions: 3 }],
      pages: [{ path: '/', views: 4 }],
    })
    expect(calls).toHaveLength(5)
    expect(calls.every(call => call.text.includes("path NOT LIKE '/admin%'"))).toBe(true)
    expect(calls.every(call => call.text.includes('America/Toronto'))).toBe(true)
    expect(calls.every(call => call.values[0] === 30)).toBe(true)
  })
})
