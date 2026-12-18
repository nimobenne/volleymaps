import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowUpRight, Waves, Trees, Building2 } from 'lucide-react'
import type { GameSession, Venue, VenueType } from '@/types'
import Reveal from '@/components/Reveal'
import DataLoadError from '@/components/DataLoadError'
import { getApprovedVenuesAndSessions, PublicDataError } from '@/lib/data'
import { getVenueColor } from '@/lib/utils'
import { DAY_NAMES } from '@/lib/sessions'
import { SITE_URL } from '@/lib/site'
import { serializeJsonLd } from '@/lib/json-ld'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'All Volleyball Venues in Toronto',
  description: 'Every pickup and drop-in volleyball venue on VolleyMaps: indoor gyms, beach courts and grass fields across Toronto, with weekly schedules.',
  alternates: { canonical: '/venues' },
}

const GROUPS: { type: VenueType; title: string; blurb: string; Icon: typeof Waves }[] = [
  { type: 'indoor', title: 'Indoor', blurb: 'Gyms and community centres, year-round.', Icon: Building2 },
  { type: 'beach', title: 'Beach', blurb: 'Sand courts, mostly May to September.', Icon: Waves },
  { type: 'grass', title: 'Grass', blurb: 'Park pickup, summer evenings and weekends.', Icon: Trees },
]

function playDays(sessions: GameSession[]) {
  const days = [...new Set(sessions.map(s => s.day_of_week).filter((d): d is number => d != null))].sort()
  return days.map(d => DAY_NAMES[d])
}

export default async function VenuesPage() {
  let venues: Venue[]
  let sessions: GameSession[]
  try {
    ;({ venues, sessions } = await getApprovedVenuesAndSessions())
  } catch (error) {
    if (error instanceof PublicDataError) return <DataLoadError />
    throw error
  }

  const byVenue = new Map<string, GameSession[]>()
  for (const s of sessions) byVenue.set(s.venue_id, [...(byVenue.get(s.venue_id) ?? []), s])

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Volleyball venues in Toronto',
    itemListElement: venues.map((v, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/venues/${v.slug}`, name: v.name })),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(itemList) }} />
      <section className="relative overflow-hidden border-b border-border grain">
        <div aria-hidden className="absolute inset-0 floodlight" />
        <div aria-hidden className="absolute inset-0 court-lines" />
        <div className="relative mx-auto max-w-5xl px-4 pb-10 pt-12 md:pb-14 md:pt-16">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Toronto · {venues.length} venues</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h1 className="mt-2 font-display text-5xl font-extrabold uppercase italic leading-[0.9] tracking-wide md:text-7xl">
              Every court<br />in the city
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-4 max-w-lg text-sm text-muted-foreground md:text-base">
              Indoor drop-ins, beach courts and park pickup, all in one list. Tap a venue for its weekly schedule, prices and directions.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 pb-24 pt-10">
        {GROUPS.map(({ type, title, blurb, Icon }) => {
          const list = venues.filter(v => v.type === type)
          if (list.length === 0) return null
          const color = getVenueColor(type)
          return (
            <section key={type} className="mb-14" aria-labelledby={`group-${type}`}>
              <Reveal className="mb-5 flex items-end justify-between gap-4 border-b border-border pb-3">
                <div>
                  <h2 id={`group-${type}`} className="flex items-center gap-2 font-display text-3xl font-extrabold uppercase italic tracking-wide">
                    <Icon className="h-6 w-6" style={{ color }} aria-hidden /> {title}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{blurb}</p>
                </div>
                <span className="font-display text-4xl font-extrabold italic text-white/10">{list.length}</span>
              </Reveal>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((v, i) => {
                  const own = byVenue.get(v.id) ?? []
                  const days = playDays(own)
                  const free = own.some(s => s.cost_type === 'free')
                  return (
                    <Reveal as="li" key={v.id} delay={Math.min(i, 8) * 0.03}>
                      <Link
                        href={`/venues/${v.slug}`}
                        className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/15 hover:shadow-[0_18px_40px_-20px_rgb(0_0_0/0.9)]"
                      >
                        <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100" style={{ backgroundColor: color }} />
                        <span className="flex items-start justify-between gap-3">
                          <span className="font-display text-lg font-bold uppercase italic leading-tight tracking-wide">{v.name}</span>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                        </span>
                        <span className="mt-1 truncate text-xs text-muted-foreground">{v.address}</span>
                        <span className="mt-auto flex flex-wrap items-center gap-1 pt-3">
                          {days.length > 0 ? days.map(d => (
                            <span key={d} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{d}</span>
                          )) : (
                            <span className="text-[11px] text-muted-foreground/70">No sessions listed right now</span>
                          )}
                          {free && <span className="rounded-md bg-live/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-live">Free</span>}
                        </span>
                      </Link>
                    </Reveal>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
