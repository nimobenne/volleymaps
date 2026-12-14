import { timingSafeEqual } from 'node:crypto'

export type DailyCount = { date: string; visits: number; goals: number }
export type SourceCount = { channel: string | null; goals: number }

export function isAuthorizedSummaryRequest(configuredKey: string | undefined, authorization: string | undefined): boolean {
  if (!configuredKey || configuredKey.length < 24 || !authorization?.startsWith('Bearer ')) return false

  const supplied = authorization.slice('Bearer '.length)
  const expectedBuffer = Buffer.from(configuredKey, 'utf8')
  const suppliedBuffer = Buffer.from(supplied, 'utf8')
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer)
}

export function percentConversion(goals: number, visits: number): number {
  if (visits <= 0) return 0
  return Math.min(100, Math.round((goals / visits) * 1000) / 10)
}

export function createDailySeries(today: string, rows: DailyCount[]): DailyCount[] {
  const byDate = new Map(rows.map(row => [row.date, {
    date: row.date,
    visits: Number(row.visits),
    goals: Number(row.goals),
  }]))
  const todayDate = new Date(`${today}T00:00:00.000Z`)
  const days: DailyCount[] = []

  for (let offset = 89; offset >= 0; offset -= 1) {
    const date = new Date(todayDate)
    date.setUTCDate(date.getUTCDate() - offset)
    const key = date.toISOString().slice(0, 10)
    days.push(byDate.get(key) ?? { date: key, visits: 0, goals: 0 })
  }

  return days
}

export function pickTopSource(rows: SourceCount[]): { channel: string; goals: number } | null {
  if (rows.length === 0) return null
  const top = rows.reduce((best, row) => Number(row.goals) > Number(best.goals) ? row : best)
  return { channel: top.channel ?? 'direct', goals: Number(top.goals) }
}

export function utcDateString(date: Date): string {
  return date.toISOString().slice(0, 10)
}
