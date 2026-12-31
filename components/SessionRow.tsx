'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { GameSession, Venue } from '@/types'
import { ageLimit, formatTime, isLiveNow, isStartingSoon, hasEnded, minutesUntilStart, formatStartsIn } from '@/lib/sessions'
import { buildCalendarUrls } from '@/lib/calendar'
import { getVenueLabel } from '@/lib/utils'
import { useMounted } from '@/lib/hooks'
import { SITE_URL } from '@/lib/site'
import { ChevronDown, ExternalLink, CalendarPlus, Navigation, ArrowRight, MapPinned } from 'lucide-react'
import RsvpButton, { useRsvpState } from './RsvpButton'
import CostChip from './CostChip'
import ShareButton from './ShareButton'
import { sendTrackingEvent } from '@/lib/tracking-client'

// One row shape for every surface: the feed, the map popover and the venue
// page. Collapsed it is two lines you can scan down a column of fifty; expanded
// it carries everything you need to actually show up. The actions used to sit
// on every collapsed card, which is what made the old list impossible to skim.

interface SessionRowProps {
  session: GameSession
  venue: Venue
  /** Off on the venue page, where the venue is already the page you're on. */
  showVenueName?: boolean
  dimmed?: boolean
  /** When given (homepage), the expanded row offers "Show on map". */
  onShowOnMap?: () => void
}

const SKILL_LABEL: Record<string, string> = {
  all: 'All levels',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  competitive: 'Competitive',
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export default function SessionRow({ session, venue, showVenueName = true, dimmed = false, onShowOnMap }: SessionRowProps) {
  // A shared link points at one session, so open it on arrival rather than
  // landing the visitor on a collapsed row they have to hunt for. Read via an
  // external store rather than an effect: the server snapshot is `false`, so
  // SSR and the first client render agree and nothing sets state during render.
  const isLinkTarget = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash === `#session-${session.id}`,
    () => false,
  )
  // null = follow the link target; true/false = the visitor has since decided.
  const [toggled, setToggled] = useState<boolean | null>(null)
  const open = toggled ?? isLinkTarget
  useEffect(() => {
    if (open) sendTrackingEvent({ event: 'game_view', venue_id: venue.id, session_id: session.id })
  }, [open, session.id, venue.id])
  // Live / soon / ended depend on the clock. Venue pages and the homepage are
  // cached HTML (ISR), so these only render after hydration; otherwise a page
  // built at 6pm and opened at 9pm disagrees with the client (React #418).
  const mounted = useMounted()
  const live = mounted && isLiveNow(session)
  const soon = mounted && !live && isStartingSoon(session)
  const ended = mounted && hasEnded(session)
  const startsIn = soon ? minutesUntilStart(session) : null
  const isOneTime = !session.recurring && !!session.specific_date
  const ages = ageLimit(session.notes)

  // After mount only: cached HTML would keep the links from the day it was built.
  const calendar = mounted ? buildCalendarUrls(session, venue) : null
  const { count: rsvpCount } = useRsvpState(session.id)
  const shareUrl = `${SITE_URL}/venues/${venue.slug}#session-${session.id}`
  const shareText = rsvpCount && rsvpCount > 0
    ? `${rsvpCount} ${rsvpCount === 1 ? 'person is' : 'people are'} going to ${session.title} at ${venue.name} — join them:`
    : `Join ${session.title} at ${venue.name}:`

  const dateDisplay = session.specific_date
    ? new Date(session.specific_date + 'T00:00:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
    : null

  // Line 2 leads with whatever identifies this game and isn't already on screen.
  // "All levels" is dropped: it applies to ~87% of sessions, so printing it
  // pushes the venue name into an ellipsis to say almost nothing.
  const secondary = [
    showVenueName ? venue.name : session.title,
    session.skill_level === 'all' ? null : SKILL_LABEL[session.skill_level] ?? session.skill_level,
    getVenueLabel(venue.type),
  ].filter(Boolean)

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${venue.address}, ${venue.city || 'Toronto'}, ON`,
  )}`

  return (
    <div
      id={`session-${session.id}`}
      className={`border-b border-border last:border-0 scroll-mt-16 transition-opacity ${dimmed || ended ? 'opacity-55' : 'opacity-100'}`}
    >
      <button
        type="button"
        onClick={() => setToggled(!open)}
        aria-expanded={open}
        aria-label={`${session.title} at ${venue.name}, ${formatTime(session.start_time)} to ${formatTime(session.end_time)}${ages ? `, ${ages.replace(/(\d+)\+/, '$1 and up')} only` : ''}${live ? ', on now' : ended ? ', ended' : ''}`}
        className="group/row -mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span aria-hidden className="mt-[7px] shrink-0">
          {live ? (
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-live" />
            </span>
          ) : soon ? (
            <span className="block h-2 w-2 rounded-full bg-soon" />
          ) : (
            <span className={`block h-2 w-2 rounded-full border ${ended ? 'border-border bg-border' : 'border-muted-foreground/50'}`} />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-bold tabular-nums text-foreground/90 whitespace-nowrap">
              {formatTime(session.start_time)} – {formatTime(session.end_time)}
              {dateDisplay && <span className="font-normal text-muted-foreground ml-1.5">{dateDisplay}</span>}
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              {live && (
                <span className="text-xs font-bold uppercase text-live">On now</span>
              )}
              {soon && (
                <span className="text-xs font-bold uppercase text-soon">
                  {startsIn != null ? formatStartsIn(startsIn) : 'Soon'}
                </span>
              )}
              {ended && (
                <span className="text-xs font-bold uppercase text-muted-foreground">Ended</span>
              )}
              <CostChip costType={session.cost_type} costCents={session.cost_cents} costLabel={session.cost_label} />
            </span>
          </span>

          <span className="flex items-center justify-between gap-2 mt-0.5">
            <span className="text-xs text-muted-foreground truncate">
              {secondary.join(' · ')}
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {session.featured && (
                <span className="relative overflow-hidden whitespace-nowrap rounded-full border border-primary/30 bg-primary/15 px-1.5 py-0.5 text-xs font-bold uppercase text-primary">
                  <span className="relative">Featured</span>
                </span>
              )}
              {isOneTime && (
                <span className="whitespace-nowrap rounded-full bg-indoor/15 px-1.5 py-0.5 text-xs font-bold uppercase text-indoor-soft">
                  One-time
                </span>
              )}
              <ChevronDown
                aria-hidden
                className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </span>
          </span>
          {/* Its own line, so a narrow screen never cuts it off. */}
          {ages && <span className="mt-0.5 block text-xs font-bold text-primary">{ages} only</span>}
        </span>
      </button>

      <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="details"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
        <div className="pb-3 pl-4 flex flex-col gap-2.5">
          {showVenueName && (
            <p className="text-sm font-semibold leading-snug">{session.title}</p>
          )}

          {session.notes && (
            <p className="text-xs text-muted-foreground leading-relaxed">{session.notes}</p>
          )}

          <div className="flex flex-col gap-1">
            <a
              href={directionsUrl}
              onClick={() => sendTrackingEvent({ event: 'directions_click', venue_id: venue.id, session_id: session.id })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors w-fit focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
            >
              <Navigation className="h-3 w-3 shrink-0" />
              <span className="truncate">{venue.address}</span>
            </a>
            {showVenueName && (
              <Link
                href={`/venues/${venue.slug}`}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors w-fit focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
              >
                Full schedule at {venue.name} <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <RsvpButton sessionId={session.id} />
            <ShareButton url={shareUrl} text={shareText} compact />
            {calendar && (
              <>
                <a
                  href={calendar.googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> Google
                </a>
                <a
                  href={calendar.icsUri}
                  download={`${session.title.replace(/\s+/g, '-').toLowerCase()}.ics`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> iCal
                </a>
              </>
            )}
            {session.contact_link && (
              <a
                href={session.contact_link}
                onClick={() => sendTrackingEvent({ event: 'contact_click', venue_id: venue.id, session_id: session.id })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
              >
                Join / register <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {onShowOnMap && (
              <button
                type="button"
                onClick={onShowOnMap}
                className="inline-flex items-center gap-1 rounded text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <MapPinned className="h-3.5 w-3.5" /> Show on map
              </button>
            )}
          </div>
        </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}
