import type { GameSession } from '@/types'
import { isInSeason, torontoToday } from './data'

export interface VenueSessionSplit {
  current: GameSession[]
  upcoming: GameSession[]
  ended: GameSession[]
}

export type VenueSessionState = 'current' | 'upcoming' | 'ended' | 'empty'

export function splitVenueSessions(sessions: GameSession[], today = torontoToday()): VenueSessionSplit {
  const current: GameSession[] = []
  const upcoming: GameSession[] = []
  const ended: GameSession[] = []

  for (const session of sessions) {
    if (
      (session.season_start != null && session.season_start > today)
      || (!session.recurring && session.specific_date != null && session.specific_date > today)
    ) {
      upcoming.push(session)
    } else if (isInSeason(session, today)) {
      current.push(session)
    } else if (
      (session.season_end != null && session.season_end < today)
      || (!session.recurring && session.specific_date != null && session.specific_date < today)
    ) {
      ended.push(session)
    }
  }

  return { current, upcoming, ended }
}

export function venueSessionState(split: VenueSessionSplit): VenueSessionState {
  if (split.current.length) return 'current'
  if (split.upcoming.length) return 'upcoming'
  if (split.ended.length) return 'ended'
  return 'empty'
}

export function venueSessionStartDate(session: GameSession): string | null {
  if (!session.recurring && session.specific_date) return session.specific_date
  return session.season_start ?? null
}

export function formatVenueDate(date: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC', month: 'short', day: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`))
}
