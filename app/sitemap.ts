import type { MetadataRoute } from 'next'
import { getVenues } from '@/lib/data'
import { SITE_URL } from '@/lib/site'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/venues`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/add-your-game`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/brand`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.1 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.1 },
  ]

  const venues = await getVenues()

  // Schedules change weekly (the city sync rewrites them), so venue pages are
  // stamped with the time the sitemap was built rather than the venue's
  // creation date, which said nothing about when its schedule last changed.
  const venueRoutes: MetadataRoute.Sitemap = (venues ?? []).map(v => ({
    url: `${SITE_URL}/venues/${v.slug}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  return [...staticRoutes, ...venueRoutes]
}
