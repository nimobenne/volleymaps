import { beforeEach, describe, expect, it, vi } from 'vitest'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('@/lib/db', () => ({ query }))

describe('admin login rate limit', () => {
  beforeEach(() => {
    vi.resetModules()
    query.mockReset()
  })

  it('uses a Neon upsert with a hashed IP and blocks attempt six', async () => {
    query.mockResolvedValue([{ attempts: 6 }])
    const { isAdminLoginRateLimited } = await import('./admin-rate-limit')
    expect(await isAdminLoginRateLimited('203.0.113.4')).toBe(true)
    expect(query).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT (ip_hash)'), [expect.any(String)])
    expect(query.mock.calls[0][1][0]).not.toBe('203.0.113.4')
  })

  it('allows attempts one through five', async () => {
    query.mockResolvedValue([{ attempts: 5 }])
    const { isAdminLoginRateLimited } = await import('./admin-rate-limit')
    expect(await isAdminLoginRateLimited('203.0.113.5')).toBe(false)
  })

  it('fails closed when Neon is unavailable', async () => {
    query.mockRejectedValue(new Error('unavailable'))
    const { isAdminLoginRateLimited } = await import('./admin-rate-limit')
    expect(await isAdminLoginRateLimited('203.0.113.6')).toBe(true)
  })
})
