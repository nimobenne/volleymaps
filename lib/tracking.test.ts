import { afterEach, describe, expect, it, vi } from 'vitest'
import { getTrackingChannel, shouldIgnoreTracking } from './tracking'
import { sendTrackingEvent } from './tracking-client'

afterEach(() => vi.unstubAllGlobals())

describe('tracking privacy helpers', () => {
  it('skips tracking for the local ignore flag and admin routes', () => {
    expect(shouldIgnoreTracking('/', '1')).toBe(true)
    expect(shouldIgnoreTracking('/admin/stats', null)).toBe(true)
    expect(shouldIgnoreTracking('/', null)).toBe(false)
  })

  it('uses known referrer channels and sanitizes utm_source', () => {
    expect(getTrackingChannel('', 'https://www.google.com/search?q=volleyball')).toBe('google')
    expect(getTrackingChannel('?utm_source=Mail%20List!', '')).toBe('maillist')
    expect(getTrackingChannel('', '')).toBe('direct')
  })

  it('does not send when vm:ignore is enabled', () => {
    const sendBeacon = vi.fn()
    const fetchMock = vi.fn()
    vi.stubGlobal('window', {
      localStorage: { getItem: () => '1' },
      location: { pathname: '/' },
    })
    vi.stubGlobal('navigator', { sendBeacon })
    vi.stubGlobal('fetch', fetchMock)

    sendTrackingEvent({ event: 'pageview' })

    expect(sendBeacon).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
