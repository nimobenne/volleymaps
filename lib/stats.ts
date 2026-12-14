import 'server-only'
import { dbResult } from '@/lib/db'

export type StatsDays = 7 | 30 | 90

export interface ListingStats {
  days: StatsDays
  totals: { sessions: number; gameViews: number; contactClicks: number; contactRate: number }
  daily: { day: string; sessions: number; gameViews: number; contactClicks: number }[]
  games: { venueName: string; title: string; featured: boolean; views: number; contactClicks: number; directionsClicks: number }[]
  channels: { channel: string; sessions: number }[]
  pages: { path: string; views: number }[]
}

const SINCE = "((date_trunc('day', now() AT TIME ZONE 'America/Toronto') - (($1::int - 1) * interval '1 day')) AT TIME ZONE 'America/Toronto')"

const numberValue = (value: unknown) => Number(value ?? 0)

export async function getListingStats(days: StatsDays = 30): Promise<ListingStats> {
  const [summary, daily, games, channels, pages] = await Promise.all([
    dbResult<Record<string, unknown>>(
      `SELECT count(DISTINCT sid) FILTER (WHERE event = 'pageview') AS sessions,
        count(*) FILTER (WHERE event = 'game_view') AS game_views,
        count(*) FILTER (WHERE event = 'contact_click') AS contact_clicks
       FROM vm_events WHERE ts >= ${SINCE} AND path NOT LIKE '/admin%'`, [days]),
    dbResult<Record<string, unknown>>(
      `WITH bounds AS (
         SELECT (now() AT TIME ZONE 'America/Toronto')::date - ($1::int - 1) AS start_day,
                (now() AT TIME ZONE 'America/Toronto')::date AS end_day
       ), days AS (
         SELECT generate_series(start_day, end_day, interval '1 day')::date AS day FROM bounds
       )
       SELECT days.day::text AS day,
         count(DISTINCT e.sid) FILTER (WHERE e.event = 'pageview') AS sessions,
         count(*) FILTER (WHERE e.event = 'game_view') AS game_views,
         count(*) FILTER (WHERE e.event = 'contact_click') AS contact_clicks
       FROM days LEFT JOIN vm_events e
         ON (e.ts AT TIME ZONE 'America/Toronto')::date = days.day
         AND e.ts >= ${SINCE} AND e.path NOT LIKE '/admin%'
       GROUP BY days.day ORDER BY days.day`, [days]),
    dbResult<Record<string, unknown>>(
      `SELECT v.name AS venue_name, s.title, s.featured,
         count(*) FILTER (WHERE e.event = 'game_view') AS views,
         count(*) FILTER (WHERE e.event = 'contact_click') AS contact_clicks,
         count(*) FILTER (WHERE e.event = 'directions_click') AS directions_clicks
       FROM game_sessions s JOIN venues v ON v.id = s.venue_id
       LEFT JOIN vm_events e ON e.session_id = s.id AND e.ts >= ${SINCE} AND e.path NOT LIKE '/admin%'
       GROUP BY v.name, s.id, s.title, s.featured
       ORDER BY views DESC, v.name, s.title`, [days]),
    dbResult<Record<string, unknown>>(
      `SELECT coalesce(channel, 'unknown') AS channel, count(DISTINCT sid) AS sessions
       FROM vm_events WHERE event = 'pageview' AND ts >= ${SINCE} AND path NOT LIKE '/admin%'
       GROUP BY channel ORDER BY sessions DESC, channel`, [days]),
    dbResult<Record<string, unknown>>(
      `SELECT path, count(*) AS views FROM vm_events
       WHERE event = 'pageview' AND ts >= ${SINCE} AND path NOT LIKE '/admin%'
       GROUP BY path ORDER BY views DESC, path LIMIT 10`, [days]),
  ])

  const summaryRow = summary.data?.[0] ?? {}
  const sessions = numberValue(summaryRow.sessions)
  const gameViews = numberValue(summaryRow.game_views)
  const contactClicks = numberValue(summaryRow.contact_clicks)

  return {
    days,
    totals: { sessions, gameViews, contactClicks, contactRate: gameViews ? contactClicks / gameViews * 100 : 0 },
    daily: (daily.data ?? []).map(row => ({
      day: String(row.day), sessions: numberValue(row.sessions),
      gameViews: numberValue(row.game_views), contactClicks: numberValue(row.contact_clicks),
    })),
    games: (games.data ?? []).map(row => ({
      venueName: String(row.venue_name), title: String(row.title), featured: Boolean(row.featured),
      views: numberValue(row.views), contactClicks: numberValue(row.contact_clicks),
      directionsClicks: numberValue(row.directions_clicks),
    })),
    channels: (channels.data ?? []).map(row => ({ channel: String(row.channel), sessions: numberValue(row.sessions) })),
    pages: (pages.data ?? []).map(row => ({ path: String(row.path), views: numberValue(row.views) })),
  }
}
