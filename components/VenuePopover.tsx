'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { motion, type PanInfo } from 'motion/react'
import { X, MapPin, ExternalLink, ArrowRight, Navigation } from 'lucide-react'
import type { Venue, GameSession } from '@/types'
import { getAllSessionsSorted, hasEnded, DAY_NAMES_FULL } from '@/lib/sessions'
import { isNewVenue, getVenueColor, getVenueLabel } from '@/lib/utils'
import SessionRow from './SessionRow'
import WeatherChip from './WeatherChip'
import { sendTrackingEvent } from '@/lib/tracking-client'

interface VenuePopoverProps {
  venue: Venue
  sessions: GameSession[]
  onClose: () => void
}


export default function VenuePopover({ venue, sessions, onClose }: VenuePopoverProps) {
  const { today, upcoming } = getAllSessionsSorted(sessions)
  const todayLeft = today.filter(s => !hasEnded(s))
  const nextDay = upcoming[0]?.day_of_week
  const nextGames = nextDay != null ? upcoming.filter(s => s.day_of_week === nextDay).slice(0, 2) : upcoming.slice(0, 1)
  const venueColor = getVenueColor(venue.type)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Move focus into the card so keyboard users land on what they just opened.
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }) }, [venue.id])

  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${venue.address}, ${venue.city || 'Toronto'}, ON`)}`

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > 80 || info.velocity.y > 500) onClose()
  }

  return (
    <motion.section
      aria-label={`${venue.name} details`}
      className="absolute inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] z-30 overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl shadow-black/60 md:inset-x-auto md:bottom-6 md:left-4 md:w-[22rem]"
      initial={{ opacity: 0, y: 40, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.97, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.05, bottom: 0.6 }}
      onDragEnd={onDragEnd}
      onClick={e => e.stopPropagation()}
    >
      {/* Type header: a lit band in the venue colour */}
      <div className="relative h-16 overflow-hidden">
        {venue.photo_url ? (
          <Image src={venue.photo_url} alt="" fill className="object-cover opacity-70" sizes="352px" />
        ) : (
          <div
            className="absolute inset-0 court-lines"
            style={{ background: `radial-gradient(ellipse 90% 140% at 20% 0%, color-mix(in oklch, ${venueColor} 45%, transparent), transparent 70%)` }}
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
        <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: venueColor }} />
        <div className="mx-auto mt-1.5 h-1 w-9 rounded-full bg-white/25 md:hidden" aria-hidden />
      </div>

      <div className="-mt-6 px-4 pb-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="relative min-w-0">
            <div className="mb-1 flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: venueColor }}>
                {getVenueLabel(venue.type)}
              </span>
              {isNewVenue(venue) && (
                <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary">New</span>
              )}
            </div>
            <h3 className="font-display text-xl font-extrabold uppercase italic leading-tight tracking-wide">{venue.name}</h3>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{venue.address}</span>
            </p>
            {venue.type !== 'indoor' && (
              <div className="mt-1">
                <WeatherChip />
              </div>
            )}
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            className="relative -mr-1.5 shrink-0 rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close venue details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {todayLeft.length > 0 ? (
          <div className="mb-3">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Today</p>
            {todayLeft.slice(0, 2).map(s => (
              <SessionRow key={s.id} session={s} venue={venue} showVenueName={false} />
            ))}
          </div>
        ) : nextGames.length > 0 ? (
          <div className="mb-3">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {today.length > 0 ? 'Done for today · next ' : 'Next '}
              {nextDay != null ? DAY_NAMES_FULL[nextDay] : 'game'}
            </p>
            {nextGames.map(s => (
              <SessionRow key={s.id} session={s} venue={venue} showVenueName={false} />
            ))}
          </div>
        ) : (
          <p className="mb-3 text-xs text-muted-foreground">No games on the schedule right now.</p>
        )}

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <Link
            href={`/venues/${venue.slug}`}
            className="group flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-bold text-primary-foreground transition hover:brightness-110 active:scale-[0.98]"
          >
            Full schedule <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href={directions}
            onClick={() => sendTrackingEvent({ event: 'directions_click', venue_id: venue.id })}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <Navigation className="h-4 w-4" /> Directions
          </a>
          {venue.website && (
            <a
              href={venue.website}
              target="_blank"
              rel="noopener noreferrer"
              className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={`${venue.name} website (opens in a new tab)`}
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </motion.section>
  )
}
