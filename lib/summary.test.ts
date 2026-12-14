import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import {
  createDailySeries,
  isAuthorizedSummaryRequest,
  percentConversion,
  pickTopSource,
} from './summary'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))

vi.mock('./db', () => ({ query }))

describe('admin summary helpers', () => {
  it('authorizes only a matching key with a sufficiently long configured secret', () => {
    expect(isAuthorizedSummaryRequest(undefined, 'Bearer abcdefghijklmnopqrstuvwx')).toBe(false)
    expect(isAuthorizedSummaryRequest('short', 'Bearer short')).toBe(false)
    expect(isAuthorizedSummaryRequest('abcdefghijklmnopqrstuvwx', undefined)).toBe(false)
    expect(isAuthorizedSummaryRequest('abcdefghijklmnopqrstuvwx', 'Bearer abcdefghijklmnopqrstuvwy')).toBe(false)
    expect(isAuthorizedSummaryRequest('abcdefghijklmnopqrstuvwx', 'Bearer abcdefghijklmnopqrstuvwx')).toBe(true)
  })

  it('calculates conversion as a one decimal percentage capped at 100', () => {
    expect(percentConversion(1, 3)).toBe(33.3)
    expect(percentConversion(4, 2)).toBe(100)
    expect(percentConversion(0, 0)).toBe(0)
  })

  it('fills missing UTC days across 90 days, oldest first', () => {
    const days = createDailySeries('2026-12-14', [{ date: '2026-12-14', visits: 5, goals: 2 }])
    expect(days).toHaveLength(90)
    expect(days[0]).toEqual({ date: '2026-09-16', visits: 0, goals: 0 })
    expect(days[89]).toEqual({ date: '2026-12-14', visits: 5, goals: 2 })
  })

  it('selects the highest goal source and maps null to direct', () => {
    expect(pickTopSource([{ channel: 'instagram', goals: 2 }, { channel: null, goals: 3 }]))
      .toEqual({ channel: 'direct', goals: 3 })
    expect(pickTopSource([])).toBeNull()
  })
})

describe('GET /api/admin/summary', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('HUB_STATS_KEY', 'abcdefghijklmnopqrstuvwx')
    query.mockReset().mockImplementation(async (sql: string) => {
      if (sql.includes('generate_series')) return [{ date: '2026-12-14', visits: 7, goals: 2 }]
      if (sql.includes('GROUP BY')) return [{ channel: 'instagram', goals: 2 }]
      return [{ today: 1, week: 3, month: 8, all: 20, visits_today: 10, visits_week: 25, visits_month: 80 }]
    })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('returns 503 when the configured key is missing or too short', async () => {
    vi.stubEnv('HUB_STATS_KEY', '')
    const { GET } = await import('../app/api/admin/summary/route')
    const response = await GET(new NextRequest('http://localhost/api/admin/summary'))
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false })
  })

  it('returns 401 for a missing or incorrect bearer token', async () => {
    const { GET } = await import('../app/api/admin/summary/route')
    for (const authorization of [undefined, 'Bearer wrong']) {
      const response = await GET(new NextRequest('http://localhost/api/admin/summary', {
        headers: authorization ? { authorization } : {},
      }))
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ ok: false })
    }
  })

  it('returns only the required counts and sets private response headers', async () => {
    const { GET } = await import('../app/api/admin/summary/route')
    const response = await GET(new NextRequest('http://localhost/api/admin/summary', {
      headers: { authorization: 'Bearer abcdefghijklmnopqrstuvwx' },
    }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-robots-tag')).toBe('noindex')
    const payload = await response.json()
    expect(payload).toEqual({
      ok: true,
      site: 'volleymaps',
      generatedAt: '2026-12-14T12:00:00.000Z',
      goal: { label: 'Contact clicks', today: 1, week: 3, month: 8, all: 20 },
      visits: { today: 10, week: 25, month: 80 },
      conversion: { month: 10 },
      topSource: { channel: 'instagram', goals: 2 },
      daily: expect.arrayContaining([{ date: '2026-12-14', visits: 7, goals: 2 }]),
    })
    expect(Object.keys(payload)).toEqual(['ok', 'site', 'generatedAt', 'goal', 'visits', 'conversion', 'topSource', 'daily'])
    expect(query).toHaveBeenCalledTimes(3)
  })

  it('returns 500 without details when a database query fails', async () => {
    query.mockRejectedValue(new Error('private database detail'))
    const { GET } = await import('../app/api/admin/summary/route')
    const response = await GET(new NextRequest('http://localhost/api/admin/summary', {
      headers: { authorization: 'Bearer abcdefghijklmnopqrstuvwx' },
    }))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ ok: false })
  })
})
