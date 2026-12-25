'use client'

import { getTrackingChannel, shouldIgnoreTracking, type TrackableEvent } from './tracking'

const CHANNELS = new Set(['google', 'instagram', 'facebook', 'reddit', 'direct', 'other'])

type ClientEvent = {
  event: TrackableEvent
  path?: string
  venue_id?: string
  session_id?: string
}

function ignored(path: string) {
  try {
    return shouldIgnoreTracking(path, window.localStorage.getItem('vm:ignore'))
  } catch {
    return shouldIgnoreTracking(path, null)
  }
}

function tabSessionId() {
  let sid = window.sessionStorage.getItem('vm:sid')
  if (!sid) {
    sid = crypto.randomUUID()
    window.sessionStorage.setItem('vm:sid', sid)
  }
  return sid
}

function tabChannel() {
  const stored = window.sessionStorage.getItem('vm:channel')
  if (stored) return stored
  const channel = getTrackingChannel(window.location.search, document.referrer)
  window.sessionStorage.setItem('vm:channel', channel)
  return channel
}

export function sendTrackingEvent(event: ClientEvent) {
  if (typeof window === 'undefined') return
  const path = event.path ?? window.location.pathname
  if (navigator.webdriver || ignored(path)) return

  try {
    const channel = event.event === 'pageview' ? tabChannel() : undefined
    const payload = {
      sid: tabSessionId(),
      event: event.event,
      path,
      venue_id: event.venue_id,
      session_id: event.session_id,
      channel: channel && CHANNELS.has(channel) ? channel : undefined,
      utm_source: channel && !CHANNELS.has(channel) ? channel : undefined,
    }
    const body = JSON.stringify(payload)
    if (navigator.sendBeacon?.('/api/t', new Blob([body], { type: 'application/json' }))) return
    void fetch('/api/t', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true })
  } catch {
    // Storage or browser transport failures should never interrupt navigation.
  }
}
