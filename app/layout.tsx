import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed, DM_Sans } from 'next/font/google'
import './globals.css'
import Link from 'next/link'
import MobileNav from '@/components/MobileNav'
import Track from './Track'
import SiteHeader from '@/components/SiteHeader'
import MotionProvider from '@/components/MotionProvider'
import { SITE_URL } from '@/lib/site'
import { serializeJsonLd } from '@/lib/json-ld'

const barlowCondensed = Barlow_Condensed({
  variable: '--font-barlow-condensed',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  style: ['normal', 'italic'],
})

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
})

const DESCRIPTION = 'Free map of pickup volleyball games in Toronto. Beach, grass, and indoor drop-ins, updated daily. Find a game tonight.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'VolleyMaps: Find Pickup Volleyball in Toronto',
    template: '%s · VolleyMaps',
  },
  description: DESCRIPTION,
  applicationName: 'VolleyMaps',
  keywords: ['volleyball', 'pickup volleyball', 'drop-in volleyball', 'Toronto', 'beach volleyball', 'indoor volleyball'],
  alternates: { canonical: '/' },
  openGraph: {
    siteName: 'VolleyMaps',
    title: 'VolleyMaps: Find Pickup Volleyball in Toronto',
    description: DESCRIPTION,
    url: SITE_URL,
    type: 'website',
    locale: 'en_CA',
  },
  twitter: { card: 'summary_large_image' },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'VolleyMaps',
  },
}

export const viewport: Viewport = {
  themeColor: '#1C1917',
  colorScheme: 'dark',
}

const siteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'VolleyMaps',
      description: DESCRIPTION,
      inLanguage: 'en-CA',
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#org`,
      name: 'VolleyMaps',
      url: SITE_URL,
      logo: `${SITE_URL}/brand/volleymaps-app-icon-1024.png`,
      sameAs: ['https://github.com/nimobenne/volleymaps'],
    },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA" className={`${barlowCondensed.variable} ${dmSans.variable}`}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteJsonLd) }} />
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <MotionProvider>
          <SiteHeader />

          <main id="main" className="flex-1">
            {children}
          </main>

          {/* Mobile bottom nav — footer links are hidden on mobile */}
          <MobileNav />

          <footer className="hidden h-11 shrink-0 items-center justify-center gap-4 border-t border-border bg-card px-4 text-xs text-foreground/80 md:flex">
            <span>Toronto volleyball, all in one place.</span>
            {[
              ['/venues', 'All venues'],
              ['/brand', 'Brand'],
              ['/privacy', 'Privacy'],
              ['/terms', 'Terms'],
              ['/contact', 'Contact'],
            ].map(([href, label]) => (
              <span key={href} className="flex items-center gap-4">
                <span className="text-border">·</span>
                <Link href={href} className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">{label}</Link>
              </span>
            ))}
            <span className="text-border">·</span>
            <a href="https://github.com/nimobenne/volleymaps" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
              Source on GitHub
            </a>
            <span className="text-border">·</span>
            <a href="https://hookwerk.ca/" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center transition-colors hover:text-foreground">
              Website by Hookwerk
            </a>
          </footer>
        </MotionProvider>

        <Track />
      </body>
    </html>
  )
}
