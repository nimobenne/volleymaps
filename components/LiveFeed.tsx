'use client'

import { useState } from 'react'
import { motion } from 'motion/react'
import type { Venue, GameSession } from '@/types'
import { getAllSessionsSorted, isLiveNow, isStartingSoon, hasEnded, minutesUntilStart, formatStartsIn, formatTime } from '@/lib/sessions'
import { filterSessions, type SessionFilters } from '@/lib/filters'
import { getVenueColor } from '@/lib/utils'
import { useMounted } from '@/lib/hooks'
import SessionRow from './SessionRow'
import CostChip from './CostChip'
import { Skeleton } from '@/components/ui/skeleton'
import { LocateFixed, Volleyball, Zap } from 'lucide-react'

const DAY_SHORT = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

interface LiveFeedProps {
  venues: Venue[]
  sessions: GameSession[]
  filters: SessionFilters
  userCoords?: { lat: number; lng: number } | null
  onClearFilters?: () => void
  onSelectVenue?: (venueId: string) => void
  /** Changes once a minute so live/soon/ended labels stay current. */
  tick?: number
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Only the first screenful staggers in; past that it would just feel slow.
const rowMotion = (i: number) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const, delay: Math.min(i, 12) * 0.035 },
})

export default function LiveFeed({ venues, sessions, filters, userCoords, onClearFilters, onSelectVenue }: LiveFeedProps) {
  // "Today" depends on client time: skeletons until hydrated so SSR and client agree.
  const mounted = useMounted()
  const [sortByDistance, setSortByDistance] = useState(false)

  if (!mounted) {
    return (
      <div className="flex flex-col gap-3 px-4 pt-5" role="status" aria-label="Loading games">
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
      </div>
    )
  }

  const venueMap = Object.fromEntries(venues.map(v => [v.id, v]))
  const filtered = filterSessions(sessions, venueMap, filters)
  const nearest = sortByDistance && !!userCoords

  const venueDist = (s: GameSession) => {
    const v = venueMap[s.venue_id]
    if (!v || !userCoords) return Infinity
    return distanceKm(userCoords.lat, userCoords.lng, v.lat, v.lng)
  }
  const byDistance = (list: GameSession[]) => (nearest ? [...list].sort((a, b) => venueDist(a) - venueDist(b)) : list)

  const { today, upcoming, later } = getAllSessionsSorted(filtered)
  const todaySorted = byDistance(today)
  const upcomingSorted = byDistance(upcoming)
  const laterSorted = byDistance(later)

  const liveCount = today.filter(isLiveNow).length
  const soonCount = today.filter(s => !isLiveNow(s) && isStartingSoon(s)).length
  const upNext = today.find(s => !hasEnded(s) && !isLiveNow(s))
  const upNextIn = upNext ? minutesUntilStart(upNext) : null

  const dateLabel = new Date().toLocaleDateString('en-CA', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/Toronto',
  })

  const upcomingByDay: { label: string; sessions: GameSession[] }[] = []
  if (!nearest) {
    for (const s of upcomingSorted) {
      const day = s.specific_date ? new Date(`${s.specific_date}T12:00:00Z`).getUTCDay() : s.day_of_week
      const label = day != null ? DAY_SHORT[day] : 'Flexible'
      const existing = upcomingByDay.find(g => g.label === label)
      if (existing) existing.sessions.push(s)
      else upcomingByDay.push({ label, sessions: [s] })
    }
    // Each row shows its own date.
    if (laterSorted.length > 0) upcomingByDay.push({ label: 'Later', sessions: laterSorted })
  }

  let row = 0
  const renderRow = (session: GameSession, dimmed = false) => {
    const venue = venueMap[session.venue_id]
    if (!venue) return null
    return (
      <motion.div key={session.id} {...rowMotion(row++)}>
        <SessionRow
          session={session}
          venue={venue}
          showVenueName
          dimmed={dimmed}
          onShowOnMap={onSelectVenue ? () => onSelectVenue(venue.id) : undefined}
        />
      </motion.div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="relative overflow-hidden border-b border-border px-4 pb-3 pt-5">
        <div aria-hidden className="pointer-events-none absolute inset-0 floodlight opacity-70" />
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-extrabold uppercase italic leading-none tracking-wide">Today</h2>
          <div className="flex items-center gap-1.5">
            {liveCount > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-live/40 bg-live/12 px-2.5 py-1 text-xs font-bold uppercase text-live">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-live" />
                </span>
                {liveCount} live
              </span>
            )}
            {soonCount > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-soon/50 bg-soon/15 px-2.5 py-1 text-xs font-bold uppercase text-soon">
                <span className="h-1.5 w-1.5 rounded-full bg-soon" />
                {soonCount} soon
              </span>
            )}
            {userCoords && (
              <button
                onClick={() => setSortByDistance(d => !d)}
                aria-pressed={sortByDistance}
                className={`flex min-h-11 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold uppercase transition-colors ${
                  sortByDistance ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                <LocateFixed className="h-3 w-3" /> Near me
              </button>
            )}
          </div>
        </div>
        <p className="relative mt-1 text-xs text-muted-foreground">{dateLabel}</p>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
            <Volleyball className="mb-4 h-12 w-12 text-muted-foreground/60" strokeWidth={1.5} aria-hidden />
            <p className="text-sm font-semibold">No sessions found</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">No games match your current filters.</p>
            {onClearFilters && (
              <button
                onClick={onClearFilters}
                className="mt-4 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:brightness-110"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <div className="px-4">
            {/* Up next: the one game you can still make soonest */}
            {upNext && venueMap[upNext.venue_id] && !nearest && (
              <motion.button
                type="button"
                {...rowMotion(row++)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelectVenue?.(upNext.venue_id)}
                className="group relative mt-3 w-full overflow-hidden rounded-xl border border-border bg-card p-3 text-left"
              >
                <span aria-hidden className="absolute inset-0 sheen opacity-0 transition-opacity duration-200 ease-[cubic-bezier(.16,1,.3,1)] group-hover:opacity-40" />
                <span className="relative flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-bold uppercase text-primary">
                    <Zap className="h-3 w-3" /> Up next{upNextIn != null && ` · ${formatStartsIn(upNextIn)}`}
                  </span>
                  <CostChip costType={upNext.cost_type} costCents={upNext.cost_cents} costLabel={upNext.cost_label} />
                </span>
                <span className="relative mt-1.5 block font-display text-xl font-extrabold uppercase italic leading-tight tracking-wide">
                  {formatTime(upNext.start_time)}
                  <span className="text-muted-foreground"> – {formatTime(upNext.end_time)}</span>
                </span>
                <span className="relative mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: getVenueColor(venueMap[upNext.venue_id].type) }} />
                  <span className="truncate">{venueMap[upNext.venue_id].name}</span>
                </span>
              </motion.button>
            )}

            <div className="mt-1">
              {todaySorted.length > 0
                ? todaySorted.map(s => renderRow(s, hasEnded(s)))
                : <p className="py-4 text-xs text-muted-foreground">No games today. Browse the week below.</p>}
            </div>

            {nearest ? (
              [
                { label: 'This week', list: upcomingSorted },
                { label: 'Later', list: laterSorted },
              ].map(({ label, list }) => list.length > 0 && (
                <div key={label} className="mt-2">
                  <p className="pb-1 pt-4 text-xs font-bold text-muted-foreground/70">{label} · nearest first</p>
                  {list.map(s => renderRow(s))}
                </div>
              ))
            ) : (
              upcomingByDay.map(({ label, sessions: daySessions }) => (
                <div key={label} className="mt-2">
                  <p className="sticky top-0 z-[1] -mx-4 bg-card/95 px-4 pb-1 pt-4 font-display text-sm font-bold uppercase italic tracking-[0.12em] text-muted-foreground backdrop-blur">
                    {label}
                  </p>
                  {daySessions.map(s => renderRow(s))}
                </div>
              ))
            )}
            <div className="h-6" />
          </div>
        )}
      </div>
    </div>
  )
}
