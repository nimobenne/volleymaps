import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))

vi.mock('@neondatabase/serverless', () => ({
  neon: vi.fn(() => ({ query })),
}))

let ipNumber = 0
const VALID = {
  sid: 'tab_session_1',
  event: 'game_view',
  path: '/venues/club',
  venue_id: '11111111-1111-4111-8111-111111111111',
  session_id: '22222222-2222-4222-8222-222222222222',
  channel: 'google',
}

function req(body: unknown, userAgent = 'Mozilla/5.0 (iPhone; Mobile)', ip = `192.0.2.${++ipNumber}`) {
  return new NextRequest('http://localhost/api/t', {
    method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': userAgent, 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('EVENTS_DATABASE_URL', 'postgres://events-role')
  query.mockReset().mockResolvedValue([])
})

afterEach(() => vi.unstubAllEnvs())

describe('POST /api/t', () => {
  it('inserts a valid event with a mobile device label', async () => {
    const { POST } = await import('./route')
    const response = await POST(req(VALID))
    expect(response.status).toBe(204)
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO vm_events'), [
      VALID.sid, VALID.event, VALID.path, VALID.venue_id, VALID.session_id, VALID.channel, 'mobile',
    ])
  })

  it.each([
    ['event', { event: 'purchase' }],
    ['sid', { sid: 'short' }],
    ['path', { path: 'https://example.com' }],
    ['path containing @', { path: '/person@example.com' }],
    ['venue id', { venue_id: '123' }],
    ['session id', { session_id: '123' }],
  ])('rejects an invalid %s', async (_name, replacement) => {
    const { POST } = await import('./route')
    const response = await POST(req({ ...VALID, ...replacement }))
    expect(response.status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it.each(['vm_owner=1', 'a=b; admin_session=x.y'])('drops the owner browser (%s)', async cookie => {
    const { POST } = await import('./route')
    const headers = { ...Object.fromEntries(req(VALID).headers), cookie }
    const request = new NextRequest('http://localhost/api/t', { method: 'POST', headers, body: JSON.stringify(VALID) })
    expect((await POST(request)).status).toBe(204)
    expect(query).not.toHaveBeenCalled()
  })

  it('drops bot requests without writing', async () => {
    const { POST } = await import('./route')
    const response = await POST(req(VALID, 'Googlebot/2.1'))
    expect(response.status).toBe(204)
    expect(query).not.toHaveBeenCalled()
  })

  it('returns 204 without writing when EVENTS_DATABASE_URL is unset', async () => {
    vi.stubEnv('EVENTS_DATABASE_URL', '')
    const { POST } = await import('./route')
    const response = await POST(req(VALID))
    expect(response.status).toBe(204)
    expect(query).not.toHaveBeenCalled()
  })

  it('drops admin paths without writing', async () => {
    const { POST } = await import('./route')
    const response = await POST(req({ path: '/admin/stats' }))
    expect(response.status).toBe(204)
    expect(query).not.toHaveBeenCalled()
  })

  it('rejects request bodies above 2 KB', async () => {
    const { POST } = await import('./route')
    const response = await POST(req({ ...VALID, path: `/${'x'.repeat(2100)}` }))
    expect(response.status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('sanitizes utm_source before storing it', async () => {
    const { POST } = await import('./route')
    const response = await POST(req({ ...VALID, channel: undefined, utm_source: 'Mail@Campaign!' }))
    expect(response.status).toBe(204)
    expect(query.mock.calls[0][1][5]).toBe('mailcampaign')
  })
})
