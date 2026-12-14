export const TRACKABLE_EVENTS = ['pageview', 'game_view', 'contact_click', 'directions_click'] as const

export type TrackableEvent = typeof TRACKABLE_EVENTS[number]

export function shouldIgnoreTracking(path: string, ignoreFlag: string | null): boolean {
  return path.startsWith('/admin') || ignoreFlag === '1'
}

export function getTrackingChannel(search: string, referrer: string): string {
  const source = new URLSearchParams(search).get('utm_source')
  if (source) return source.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'other'

  try {
    if (!referrer) return 'direct'
    const host = new URL(referrer).hostname.toLowerCase()
    if (host.includes('google.')) return 'google'
    if (host.includes('instagram.')) return 'instagram'
    if (host.includes('facebook.') || host === 'fb.com') return 'facebook'
    if (host.includes('reddit.')) return 'reddit'
  } catch {
    return 'direct'
  }
  return 'other'
}
