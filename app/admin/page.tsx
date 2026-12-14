import { redirect } from 'next/navigation'
import { dbResult } from '@/lib/db'
import { isAdminAuthenticated } from '@/lib/admin-session'
import { Submission, Venue, GameSession } from '@/types'
import AdminClient from './AdminClient'
import { getListingStats, type StatsDays } from '@/lib/stats'

export const dynamic = 'force-dynamic'

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!(await isAdminAuthenticated())) redirect('/admin/login')

  const params = await searchParams
  const days: StatsDays = params.days === '7' ? 7 : params.days === '90' ? 90 : 30

  const [subs, vens, sess, stats] = await Promise.all([
    dbResult<Submission>('SELECT * FROM submissions ORDER BY created_at DESC'),
    dbResult<Venue>('SELECT * FROM venues ORDER BY name'),
    dbResult<GameSession>('SELECT * FROM game_sessions ORDER BY start_time'),
    getListingStats(days),
  ])

  // A failed query used to render as empty lists, which reads as "no
  // submissions" rather than "the database is down". Say which it is.
  const loadError = !process.env.DATABASE_URL
    ? 'DATABASE_URL is not set, so nothing below is real data and changes will not save.'
    : [subs, vens, sess].find(r => r.error)?.error?.message ?? null

  return (
    <AdminClient
      submissions={(subs.data ?? []) as Submission[]}
      venues={(vens.data ?? []) as Venue[]}
      sessions={(sess.data ?? []) as GameSession[]}
      stats={stats}
      loadError={loadError}
    />
  )
}
