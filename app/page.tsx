export const revalidate = 3600

import HomeClient from '@/components/HomeClient'
import DataLoadError from '@/components/DataLoadError'
import Link from 'next/link'
import { getApprovedVenuesAndSessions, PublicDataError } from '@/lib/data'
import type { GameSession, Venue } from '@/types'

export default async function HomePage() {
  let venues: Venue[]
  let sessions: GameSession[]
  try {
    ;({ venues, sessions } = await getApprovedVenuesAndSessions())
  } catch (error) {
    if (error instanceof PublicDataError) return <DataLoadError />
    throw error
  }
  const venueSessions = new Map<string, number>()
  const typeCounts = { indoor: 0, beach: 0, grass: 0 }
  for (const venue of venues) typeCounts[venue.type] += 1
  for (const session of sessions) venueSessions.set(session.venue_id, (venueSessions.get(session.venue_id) ?? 0) + 1)
  const popularVenues = [...venues]
    .sort((a, b) => (venueSessions.get(b.id) ?? 0) - (venueSessions.get(a.id) ?? 0) || a.name.localeCompare(b.name))
    .slice(0, 8)

  return (
    <>
      <div className="h-[calc(100dvh-3.25rem)] overflow-hidden md:h-[calc(100dvh-5.75rem)]">
        <h1 className="sr-only">Find pickup volleyball games in Toronto</h1>
        <HomeClient venues={venues} sessions={sessions} />
      </div>

      <section className="mx-auto max-w-5xl space-y-8 px-4 pt-12 pb-48 md:py-16" aria-labelledby="toronto-volleyball-heading">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Find a court that fits</p>
          <h2 id="toronto-volleyball-heading" className="mt-2 font-display text-3xl font-extrabold uppercase italic tracking-wide md:text-4xl">
            Pickup volleyball across Toronto
          </h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            VolleyMaps brings Toronto pickup volleyball listings together on one map. There are currently {venues.length} approved venues: {typeCounts.indoor} indoor, {typeCounts.beach} beach, and {typeCounts.grass} grass. The schedule includes {sessions.length} listed {sessions.length === 1 ? 'session' : 'sessions'} across those venues. Use the map and game list above to see what is nearby, then open a venue page for its address, schedule, skill information, and any listed cost or organiser details.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-7 text-muted-foreground">
            <h3 className="font-display text-xl font-bold uppercase italic tracking-wide text-foreground">Choose by court and schedule</h3>
            <p>
              Indoor, beach, and grass games have different seasons, surfaces, and equipment needs. Start with the venue type that suits the game you want. The filters above can narrow the list by day, skill level, and cost when those details are available for a session. Search by venue name or neighbourhood to focus on places you can reach.
            </p>
            <p>
              Schedules can change as organisers update their listings. Open a venue to check the session day and time before you travel. A venue page also shows directions and links supplied by the organiser where available. If a time, price, or venue detail looks out of date, use the listing update link on that page so the information can be corrected.
            </p>
          </div>
          <div className="space-y-3 text-sm leading-7 text-muted-foreground">
            <h3 className="font-display text-xl font-bold uppercase italic tracking-wide text-foreground">Plan the game you want to play</h3>
            <p>
              Check whether a session is open to all levels or lists a specific skill level. Review the cost information and contact or registration link before attending. If a listing does not include a detail, the venue page leaves it unstated rather than guessing. The map is useful for comparing locations; the venue schedule is the place to confirm the actual game time.
            </p>
            <p>
              Looking for a familiar court? Browse the venues with the most listed sessions below, or open the full <Link href="/venues" className="font-semibold text-primary hover:underline">Toronto volleyball venue directory</Link>. Each link leads to a page with the information currently held for that place. Organisers can add or update a listing through <Link href="/add-your-game" className="font-semibold text-primary hover:underline">Add your game</Link>.
            </p>
          </div>
        </div>

        {popularVenues.length > 0 && (
          <div>
            <h3 className="font-display text-xl font-bold uppercase italic tracking-wide">Popular venues</h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {popularVenues.map(venue => (
                <li key={venue.id}>
                  <Link href={`/venues/${venue.slug}`} className="block rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold transition-colors hover:border-primary/40 hover:bg-muted">
                    {venue.name}<span className="mt-1 block text-xs font-normal capitalize text-muted-foreground">{venue.type} volleyball{venueSessions.has(venue.id) ? ` · ${venueSessions.get(venue.id)} listed sessions` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  )
}
