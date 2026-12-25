import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { MapPin, ExternalLink, ArrowLeft, Waves, Trees, Building2, CalendarDays, Wallet, Gauge, Map as MapIcon } from 'lucide-react'
import type { Venue, GameSession } from '@/types'
import SessionRow from '@/components/SessionRow'
import ShareButton from '@/components/ShareButton'
import Reveal from '@/components/Reveal'
import DataLoadError from '@/components/DataLoadError'
import { DAY_NAMES_FULL } from '@/lib/sessions'
import { getVenueColor, getVenueLabel } from '@/lib/utils'
import { getVenueBySlug, getVenueSessionsWithoutSeasonFilter, getVenues, PublicDataError } from '@/lib/data'
import { nextOccurrence } from '@/lib/schedule'
import { SITE_URL } from '@/lib/site'
import { buildVenueTitle } from '@/lib/seo-title'
import { buildVenueMetaDescription, buildVenueSummary, getNearestVenues } from '@/lib/venue-content'
import { formatVenueDate, splitVenueSessions, venueSessionStartDate, venueSessionState } from '@/lib/venue-sessions'
import DirectionsLink from '@/components/VenueDirectionsLink'
import { serializeJsonLd } from '@/lib/json-ld'

export const revalidate = 3600

interface PageProps {
  params: Promise<{ slug: string }>
}

const TYPE_ICON = { beach: Waves, grass: Trees, indoor: Building2 } as const
const SCHEMA_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function daysSummary(sessions: GameSession[]): string {
  const days = [...new Set(sessions.filter(s => s.day_of_week != null).map(s => s.day_of_week as number))].sort()
  if (days.length === 0) return ''
  if (days.length === 7) return 'every day'
  return days.map(d => DAY_NAMES_FULL[d].slice(0, 3)).join(', ')
}

function costSummary(sessions: GameSession[]): string {
  const types = new Set(sessions.map(s => s.cost_type))
  if (types.size === 1 && types.has('free')) return 'Free'
  if (types.has('free')) return 'Free + paid'
  if (types.has('paid')) return 'Drop-in fee'
  if (types.has('registration')) return 'Register'
  return 'Varies'
}

function upcomingStartDate(sessions: GameSession[]): string | undefined {
  return sessions.map(venueSessionStartDate).filter((date): date is string => Boolean(date)).sort()[0]
}

function endedDate(sessions: GameSession[]): string | undefined {
  return sessions.map(session => session.recurring ? session.season_end : session.specific_date)
    .filter((date): date is string => Boolean(date)).sort().at(-1)
}

function sessionStatusDate(session: GameSession): string | undefined {
  return venueSessionStartDate(session) ?? undefined
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  let venue: Venue | null
  let sessions: GameSession[] = []
  try {
    venue = await getVenueBySlug(slug)
    if (venue) sessions = await getVenueSessionsWithoutSeasonFilter(venue.id)
  } catch (error) {
    if (error instanceof PublicDataError) return { title: 'Venue' }
    throw error
  }
  if (!venue) return { title: 'Venue not found' }
  const split = splitVenueSessions(sessions)
  const state = venueSessionState(split)
  const shownSessions = state === 'current' ? split.current
    : state === 'upcoming' ? split.upcoming
      : state === 'ended' ? split.ended.filter(session => session.recurring) : []
  const stateDate = state === 'upcoming' ? upcomingStartDate(split.upcoming)
    : state === 'ended' ? endedDate(split.ended.filter(session => session.recurring)) : undefined
  const days = daysSummary(shownSessions)
  const title = buildVenueTitle(venue.name, venue.type, venue.city)
  const description = buildVenueMetaDescription(venue, state, {
    sessions: shownSessions.length, days, cost: costSummary(shownSessions), date: stateDate,
  })
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/venues/${slug}` },
    openGraph: { title, description, url: `${SITE_URL}/venues/${slug}`, siteName: 'VolleyMaps', type: 'website' },
  }
}

export default async function VenuePage({ params }: PageProps) {
  const { slug } = await params

  let venue: Venue | null = null
  let allSessions: GameSession[]
  let venues: Venue[]
  try {
    venue = await getVenueBySlug(slug)
    if (!venue) notFound()
    ;[allSessions, venues] = await Promise.all([getVenueSessionsWithoutSeasonFilter(venue.id), getVenues()])
  } catch (error) {
    if (error instanceof PublicDataError) return <DataLoadError />
    throw error
  }

  const split = splitVenueSessions(allSessions)
  const state = venueSessionState(split)
  const currentRecurring = split.current.filter(s => s.recurring)
  const todayOneOffs = split.current.filter(s => !s.recurring && s.specific_date)
  const upcoming = split.upcoming
  const lastSeason = split.ended.filter(s => s.recurring)
  const displayedSessions = state === 'current' ? split.current
    : state === 'upcoming' ? upcoming
      : state === 'ended' ? lastSeason : []
  const stateDate = state === 'upcoming' ? upcomingStartDate(upcoming)
    : state === 'ended' ? endedDate(lastSeason) : undefined
  const byDay = DAY_NAMES_FULL.map((day, i) => ({ day, sessions: currentRecurring.filter(s => s.day_of_week === i) })).filter(d => d.sessions.length > 0)

  const venueColor = getVenueColor(venue.type)
  const TypeIcon = TYPE_ICON[venue.type] ?? Building2
  const typeLabel = getVenueLabel(venue.type)
  const url = `${SITE_URL}/venues/${venue.slug}`
  const skills = new Set(displayedSessions.map(s => s.skill_level).filter(l => l !== 'all'))
  const summary = buildVenueSummary(venue, displayedSessions, state, stateDate)
  const nearbyVenues = getNearestVenues(venue, venues)
  const organiserLink = venue.website
    ? { href: venue.website, label: 'Venue website' }
    : displayedSessions.find(session => session.contact_link)?.contact_link
      ? { href: displayedSessions.find(session => session.contact_link)!.contact_link!, label: 'Session organiser' }
      : null

  const place = {
    '@type': 'Place',
    name: venue.name,
    address: { '@type': 'PostalAddress', streetAddress: venue.address, addressLocality: venue.city || 'Toronto', addressRegion: 'ON', addressCountry: 'CA' },
    geo: { '@type': 'GeoCoordinates', latitude: venue.lat, longitude: venue.lng },
  }
  // Each session as a SportsEvent with its next real date, plus the weekly
  // pattern as a Schedule. Google needs startDate to show event results.
  const events = [...split.current, ...split.upcoming].flatMap(s => {
    const next = nextOccurrence(s)
    if (!next) return []
    return [{
      '@type': 'SportsEvent',
      name: `${s.title} at ${venue.name}`,
      sport: 'Volleyball',
      startDate: next.start,
      endDate: next.end,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location: place,
      url: `${url}#session-${s.id}`,
      image: venue.photo_url || `${url}/opengraph-image`,
      // City drop-ins are run by the City. For other games we do not know the organiser, so it stays out.
      ...(venue.slug.startsWith('city-') ? { organizer: { '@type': 'GovernmentOrganization', name: 'City of Toronto', url: 'https://www.toronto.ca' } } : {}),
      ...(s.notes ? { description: s.notes.slice(0, 300) } : {}),
      ...(s.recurring && s.day_of_week != null
        ? { eventSchedule: { '@type': 'Schedule', byDay: `https://schema.org/${SCHEMA_DAY[s.day_of_week]}`, repeatFrequency: 'P1W', startTime: s.start_time.slice(0, 5), endTime: s.end_time.slice(0, 5), scheduleTimezone: 'America/Toronto', ...(s.season_end ? { endDate: s.season_end } : {}) } }
        : {}),
      ...(s.cost_type === 'free' ? { isAccessibleForFree: true } : {}),
      ...(s.cost_type === 'free' || s.cost_cents
        ? { offers: { '@type': 'Offer', price: (s.cost_type === 'free' ? 0 : s.cost_cents! / 100).toFixed(2), priceCurrency: 'CAD', url: s.contact_link || venue.website || url, availability: 'https://schema.org/InStock' } }
        : {}),
    }]
  })
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { ...place, '@type': 'SportsActivityLocation', '@id': `${url}#place`, url, ...(venue.website ? { sameAs: [venue.website] } : {}) },
      ...events,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Venues', item: `${SITE_URL}/venues` },
          { '@type': 'ListItem', position: 2, name: venue.name, item: url },
        ],
      },
    ],
  }

  const facts = [
    { Icon: CalendarDays, label: 'Plays', value: state === 'ended' ? 'Last season' : state === 'upcoming' && stateDate ? `Starts ${formatVenueDate(stateDate)}` : state === 'current' ? daysSummary(displayedSessions) || 'See schedule' : 'See schedule' },
    { Icon: Wallet, label: 'Cost', value: displayedSessions.length ? costSummary(displayedSessions) : '–' },
    { Icon: Gauge, label: 'Level', value: skills.size ? [...skills].map(s => s[0].toUpperCase() + s.slice(1)).join(', ') : 'All levels' },
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border grain">
        {venue.photo_url ? (
          <Image src={venue.photo_url} alt="" fill priority className="object-cover opacity-35" sizes="100vw" />
        ) : null}
        <div aria-hidden className="absolute inset-0 court-lines" />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: `radial-gradient(ellipse 70% 90% at 15% 0%, color-mix(in oklch, ${venueColor} 30%, transparent), transparent 70%), linear-gradient(to bottom, transparent 40%, var(--background))` }}
        />
        <TypeIcon aria-hidden className="absolute -right-6 top-4 h-56 w-56 opacity-[0.06]" style={{ color: venueColor }} />

        <div className="relative mx-auto max-w-3xl px-4 pb-8 pt-6 md:pb-12 md:pt-10">
          <Reveal>
            <Link href="/venues" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> All venues
            </Link>
          </Reveal>
          <Reveal delay={0.05}>
            <span
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold uppercase"
              style={{ color: venueColor, borderColor: `color-mix(in oklch, ${venueColor} 40%, transparent)`, backgroundColor: `color-mix(in oklch, ${venueColor} 12%, transparent)` }}
            >
              <TypeIcon className="h-3.5 w-3.5" /> {typeLabel}
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-3 font-display text-4xl font-extrabold uppercase italic leading-[0.95] tracking-wide md:text-6xl">{venue.name}</h1>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" />
              {venue.address}{venue.city ? `, ${venue.city}` : ''}
            </p>
          </Reveal>
          <Reveal delay={0.2} className="mt-6 flex flex-wrap items-center gap-2">
            <DirectionsLink venue={venue} />
            <Link href={`/?venue=${venue.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card/60 px-5 text-sm font-semibold backdrop-blur transition-colors hover:bg-muted">
              <MapIcon className="h-4 w-4" /> See on map
            </Link>
            {venue.website && (
              <a href={venue.website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card/60 px-5 text-sm font-semibold backdrop-blur transition-colors hover:bg-muted">
                Website <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <ShareButton url={url} />
          </Reveal>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 pb-24 pt-8">
        {/* Quick facts */}
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {facts.map(({ Icon, label, value }, i) => (
            <Reveal key={label} delay={0.05 * i} className="rounded-2xl border border-border bg-card p-3 md:p-4">
              <Icon className="mb-2 h-4 w-4 text-primary" aria-hidden />
              <p className="text-xs font-bold text-muted-foreground">{label}</p>
              <p className="mt-0.5 font-display text-base font-bold uppercase italic leading-tight md:text-lg">{value}</p>
            </Reveal>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border border-border bg-card/60 p-5" aria-label="Venue summary">
          <p className="text-sm leading-7 text-muted-foreground">
            {summary}{' '}
            {organiserLink && (
              <a href={organiserLink.href} target="_blank" rel="noopener noreferrer" className="inline-tap-target font-semibold text-primary hover:underline">
                {organiserLink.label}
              </a>
            )}
          </p>
        </section>

        <section className="mt-10">
          {state === 'current' ? <>
            <Reveal><h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Weekly schedule</h2></Reveal>
            {byDay.length === 0 ? <p className="text-sm text-muted-foreground">No recurring sessions listed right now.</p> : (
              <div className="flex flex-col gap-3">
                {byDay.map(({ day, sessions: daySessions }, i) => (
                  <Reveal key={day} delay={Math.min(i, 6) * 0.04} className="rounded-2xl border border-border bg-card px-4 pb-1 pt-3">
                    <h3 className="mb-1 flex items-center gap-2 font-display text-sm font-bold text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: venueColor }} />{day}
                    </h3>
                    {daySessions.map(s => <SessionRow key={s.id} session={s} venue={venue} showVenueName={false} />)}
                  </Reveal>
                ))}
              </div>
            )}
          </> : state === 'upcoming' ? <>
            <Reveal><h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Coming up</h2></Reveal>
            <div className="flex flex-col gap-3">
              {upcoming.map((session, i) => (
                <Reveal key={session.id} delay={Math.min(i, 6) * 0.04} className="rounded-2xl border border-border bg-card px-4 pb-1 pt-2">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-soon">Starts {sessionStatusDate(session) ? formatVenueDate(sessionStatusDate(session)!) : 'soon'}</p>
                  <SessionRow session={session} venue={venue} showVenueName={false} />
                </Reveal>
              ))}
            </div>
          </> : state === 'ended' ? <>
            {lastSeason.length > 0 && <>
              <Reveal><h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Last season</h2></Reveal>
              <div className="flex flex-col gap-3">
              {lastSeason.map((session, i) => (
                <Reveal key={session.id} delay={Math.min(i, 6) * 0.04} className="rounded-2xl border border-border bg-card px-4 pb-1 pt-2">
                  {session.season_end && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">Ended {formatVenueDate(session.season_end)}</p>}
                  <SessionRow session={session} venue={venue} showVenueName={false} />
                </Reveal>
              ))}
              </div>
            </>}
            <p className="mt-3 text-sm text-muted-foreground">This venue has no sessions listed right now.</p>
          </> : <>
            <Reveal><h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Weekly schedule</h2></Reveal>
            <p className="text-sm text-muted-foreground">No sessions listed right now.</p>
          </>}
        </section>

        {state === 'current' && upcoming.length > 0 && (
          <section className="mt-10">
            <Reveal><h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Coming up</h2></Reveal>
            <div className="flex flex-col gap-3">
              {upcoming.map(session => (
                <div key={session.id} className="rounded-2xl border border-border bg-card px-4 pb-1 pt-2">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-soon">Starts {sessionStatusDate(session) ? formatVenueDate(sessionStatusDate(session)!) : 'soon'}</p>
                  <SessionRow session={session} venue={venue} showVenueName={false} />
                </div>
              ))}
            </div>
          </section>
        )}

        {state === 'current' && todayOneOffs.length > 0 && (
          <section className="mt-10">
            <Reveal>
              <h2 className="mb-5 font-display text-2xl font-extrabold uppercase italic tracking-wide">Today</h2>
            </Reveal>
            <Reveal className="rounded-2xl border border-border bg-card px-4 pb-1 pt-2">
              {todayOneOffs.map(s => <SessionRow key={s.id} session={s} venue={venue} showVenueName={false} />)}
            </Reveal>
          </section>
        )}

        {nearbyVenues.length > 0 && (
          <section className="mt-10">
            <Reveal>
              <h2 className="mb-4 font-display text-2xl font-extrabold uppercase italic tracking-wide">Nearby venues</h2>
            </Reveal>
            <ul className="grid gap-2 sm:grid-cols-2">
              {nearbyVenues.map(nearby => (
                <li key={nearby.id}>
                  <Link href={`/venues/${nearby.slug}`} className="block rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted">
                    <span className="font-semibold">{nearby.name}</span>
                    <span className="mt-1 block text-xs capitalize text-muted-foreground">{nearby.type} volleyball · {nearby.address}{nearby.city ? `, ${nearby.city}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Reveal className="mt-12 rounded-2xl border border-border bg-card p-5">
          <p className="font-display text-lg font-extrabold uppercase italic tracking-wide">Run games here?</p>
          <p className="mt-1 text-sm text-muted-foreground">Times changed or something missing? Tell us and we&apos;ll fix the listing.</p>
          <Link href="/add-your-game" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
            Update this listing <ArrowLeft className="h-4 w-4 rotate-180" />
          </Link>
        </Reveal>
      </div>
    </>
  )
}
