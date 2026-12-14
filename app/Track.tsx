'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Analytics } from '@vercel/analytics/next'
import { sendTrackingEvent } from '@/lib/tracking-client'

export default function Track() {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname) sendTrackingEvent({ event: 'pageview', path: pathname })
  }, [pathname])

  // beforeSend is a function, so Analytics must render from a client component.
  return (
    <Analytics beforeSend={(event) => {
      const path = new URL(event.url, window.location.origin).pathname
      if (path.startsWith('/admin')) return null
      try {
        if (window.localStorage.getItem('vm:ignore') === '1') return null
      } catch {
        // Continue aggregate analytics if browser storage is unavailable.
      }
      return event
    }} />
  )
}
