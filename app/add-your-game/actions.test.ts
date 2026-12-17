import { beforeEach, describe, expect, it, vi } from 'vitest'

const { activeIp, dbResult } = vi.hoisted(() => ({
  activeIp: { value: '10.0.0.1' },
  dbResult: vi.fn(),
}))

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'x-forwarded-for': activeIp.value })),
}))
vi.mock('@/lib/db', () => ({ dbResult }))

beforeEach(() => {
  vi.resetModules()
  activeIp.value = '10.0.0.1'
  dbResult.mockReset().mockResolvedValue({ error: null })
})

describe('game submission rate limit', () => {
  it('allows five submissions per IP per hour and rejects the sixth', async () => {
    const { submitGame } = await import('./actions')
    const form = new FormData()
    form.set('name', 'Organizer')
    form.set('email', 'organizer@example.com')
    form.set('venue_name', 'Court')
    form.set('address', '1 Main St')
    form.set('city', 'Toronto')
    form.set('type', 'indoor')
    form.set('schedule', 'Mondays')

    for (let i = 0; i < 5; i++) expect(await submitGame(form)).toEqual({ ok: true })
    expect(await submitGame(form)).toEqual({ error: 'Too many submissions, try again later.' })
    expect(dbResult).toHaveBeenCalledTimes(5)
  })
})
