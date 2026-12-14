import { renderOg, OG_SIZE } from '@/lib/og'
import { getVenueBySlug, getVenueSessions } from '@/lib/data'
import { DAY_NAMES } from '@/lib/sessions'
import { getVenueLabel } from '@/lib/utils'
import brand from '@/lib/brand.json'

export const alt = 'VolleyMaps venue'
export const size = OG_SIZE
export const contentType = 'image/png'
export const revalidate = 3600

export default async function VenueOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const venue = await getVenueBySlug(slug).catch(() => null)
  if (!venue) {
    return renderOg({ kicker: 'Toronto pickup volleyball', title: 'Find your next game', subtitle: 'volleymaps' })
  }
  const sessions = await getVenueSessions(venue.id).catch(() => [])
  const days = [...new Set(sessions.map(s => s.day_of_week).filter((d): d is number => d != null))].sort()
  const free = sessions.some(s => s.cost_type === 'free')
  return renderOg({
    kicker: `${getVenueLabel(venue.type)} volleyball · Toronto`,
    title: venue.name,
    subtitle: venue.address,
    accent: brand.colors[venue.type],
    chips: [...days.map(d => DAY_NAMES[d]), ...(free ? ['Free'] : [])].slice(0, 7),
  })
}
