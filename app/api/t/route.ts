import { neon } from '@neondatabase/serverless'
import { NextRequest, NextResponse } from 'next/server'
import { getClientIp, isRateLimited } from '@/lib/rate-limit'
import { TRACKABLE_EVENTS, type TrackableEvent } from '@/lib/tracking'

const SID_RE = /^[A-Za-z0-9_-]{8,64}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CHANNELS = new Set(['google', 'instagram', 'facebook', 'reddit', 'direct', 'other'])
const BOT_RE = /bot|crawl|spider|preview|vercel|python|curl|wget|headless/i
const MAX_BODY_BYTES = 2 * 1024

type EventBody = {
  sid?: unknown
  event?: unknown
  path?: unknown
  venue_id?: unknown
  session_id?: unknown
  channel?: unknown
  utm_source?: unknown
}

function noContent() {
  return new Response(null, { status: 204 })
}

function validOptionalUuid(value: unknown): value is string | null | undefined {
  return value == null || (typeof value === 'string' && UUID_RE.test(value))
}

function validEvent(value: unknown): value is TrackableEvent {
  return typeof value === 'string' && (TRACKABLE_EVENTS as readonly string[]).includes(value)
}

async function readBody(req: NextRequest, maxBytes: number): Promise<string> {
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw new Error('Body too large')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export async function POST(req: NextRequest) {
  const databaseUrl = process.env.EVENTS_DATABASE_URL
  if (!databaseUrl) return noContent()

  if (BOT_RE.test(req.headers.get('user-agent') ?? '')) return noContent()
  if (req.cookies.has('vm_owner') || req.cookies.has('admin_session')) return noContent()
  if (isRateLimited(`tracking:${getClientIp(req.headers)}`, 120, 60_000)) return noContent()

  const contentLength = Number(req.headers.get('content-length') ?? 0)
  if (contentLength > MAX_BODY_BYTES) return NextResponse.json({ error: 'Invalid body' }, { status: 400 })

  let raw: string
  let body: EventBody
  try {
    raw = await readBody(req, MAX_BODY_BYTES)
    body = JSON.parse(raw) as EventBody
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  if (typeof body.path === 'string' && body.path.startsWith('/admin')) return noContent()

  if (
    !validEvent(body.event) ||
    typeof body.sid !== 'string' || !SID_RE.test(body.sid) ||
    typeof body.path !== 'string' || body.path.length < 1 || body.path.length > 120 ||
    !body.path.startsWith('/') || body.path.includes('@') ||
    !validOptionalUuid(body.venue_id) || !validOptionalUuid(body.session_id)
  ) {
    return NextResponse.json({ error: 'Invalid event' }, { status: 400 })
  }

  let channel: string | null = null
  if (body.utm_source !== undefined && body.utm_source !== null) {
    if (typeof body.utm_source !== 'string') return NextResponse.json({ error: 'Invalid channel' }, { status: 400 })
    channel = body.utm_source.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'other'
  } else if (body.channel !== undefined && body.channel !== null) {
    if (typeof body.channel !== 'string' || !CHANNELS.has(body.channel)) {
      return NextResponse.json({ error: 'Invalid channel' }, { status: 400 })
    }
    channel = body.channel
  }

  const userAgent = req.headers.get('user-agent') ?? ''
  const device = /mobi|android|iphone|ipad/i.test(userAgent) ? 'mobile' : 'desktop'
  try {
    await neon(databaseUrl).query(
      'INSERT INTO vm_events (sid, event, path, venue_id, session_id, channel, device) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [body.sid, body.event, body.path, body.venue_id ?? null, body.session_id ?? null, channel, device],
    )
  } catch {
    // Tracking must not affect public page behavior; do not log submitted values.
    console.error('[tracking] event insert failed')
  }

  return noContent()
}
