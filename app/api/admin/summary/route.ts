import { query } from '@/lib/db'
import {
  createDailySeries,
  isAuthorizedSummaryRequest,
  percentConversion,
  pickTopSource,
  utcDateString,
  type DailyCount,
  type SourceCount,
} from '@/lib/summary'

const RESPONSE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: RESPONSE_HEADERS })
}

export async function GET(request: Request) {
  const configuredKey = process.env.HUB_STATS_KEY
  if (!configuredKey || configuredKey.length < 24) return json({ ok: false }, 503)
  if (!isAuthorizedSummaryRequest(configuredKey, request.headers.get('authorization') ?? undefined)) {
    return json({ ok: false }, 401)
  }

  try {
    const [countsRows, dailyRows, sourceRows] = await Promise.all([
      query<{
        today: number | string
        week: number | string
        month: number | string
        all: number | string
        visits_today: number | string
        visits_week: number | string
        visits_month: number | string
      }>(`SELECT
        count(DISTINCT sid) FILTER (WHERE event = 'contact_click' AND ts >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS today,
        count(DISTINCT sid) FILTER (WHERE event = 'contact_click' AND ts >= now() - interval '7 days') AS week,
        count(DISTINCT sid) FILTER (WHERE event = 'contact_click' AND ts >= now() - interval '30 days') AS month,
        count(DISTINCT sid) FILTER (WHERE event = 'contact_click') AS all,
        count(DISTINCT sid) FILTER (WHERE event = 'pageview' AND ts >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS visits_today,
        count(DISTINCT sid) FILTER (WHERE event = 'pageview' AND ts >= now() - interval '7 days') AS visits_week,
        count(DISTINCT sid) FILTER (WHERE event = 'pageview' AND ts >= now() - interval '30 days') AS visits_month
       FROM vm_events WHERE path NOT LIKE '/admin%'`),
      query<DailyCount>(`WITH days AS (
         SELECT generate_series(
           date_trunc('day', now() AT TIME ZONE 'UTC') - interval '89 days',
           date_trunc('day', now() AT TIME ZONE 'UTC'),
           interval '1 day'
         ) AS day
       )
       SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
         count(DISTINCT e.sid) FILTER (WHERE e.event = 'pageview') AS visits,
         count(DISTINCT e.sid) FILTER (WHERE e.event = 'contact_click') AS goals
       FROM days
       LEFT JOIN vm_events e ON e.ts >= days.day AT TIME ZONE 'UTC'
         AND e.ts < (days.day + interval '1 day') AT TIME ZONE 'UTC'
         AND e.path NOT LIKE '/admin%'
         AND e.event IN ('pageview', 'contact_click')
       GROUP BY days.day
       ORDER BY days.day`),
      query<SourceCount>(`SELECT coalesce(left(channel, 60), 'direct') AS channel,
         count(DISTINCT sid) AS goals
       FROM vm_events
       WHERE event = 'contact_click'
         AND ts >= now() - interval '30 days'
         AND path NOT LIKE '/admin%'
       GROUP BY coalesce(left(channel, 60), 'direct')
       ORDER BY goals DESC, channel ASC
       LIMIT 1`),
    ])

    const counts = countsRows[0]
    if (!counts) throw new Error('Summary counts missing')
    const today = utcDateString(new Date())
    const monthGoals = Number(counts.month)
    const monthVisits = Number(counts.visits_month)

    return json({
      ok: true,
      site: 'volleymaps',
      generatedAt: new Date().toISOString(),
      goal: {
        label: 'Contact clicks',
        today: Number(counts.today),
        week: Number(counts.week),
        month: monthGoals,
        all: Number(counts.all),
      },
      visits: {
        today: Number(counts.visits_today),
        week: Number(counts.visits_week),
        month: monthVisits,
      },
      conversion: { month: percentConversion(monthGoals, monthVisits) },
      topSource: pickTopSource(sourceRows),
      daily: createDailySeries(today, dailyRows),
    })
  } catch {
    return json({ ok: false }, 500)
  }
}
