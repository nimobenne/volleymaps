import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// /admin is not listed: robots.txt is public, so a Disallow line only points
// people at it. Admin pages carry a noindex meta tag instead (app/admin/layout.tsx).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
