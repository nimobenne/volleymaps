'use client'

import { Navigation } from 'lucide-react'
import type { Venue } from '@/types'
import { sendTrackingEvent } from '@/lib/tracking-client'

export default function VenueDirectionsLink({ venue }: { venue: Venue }) {
  return (
    <a
      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${venue.address}, ${venue.city || 'Toronto'}, ON`)}`}
      onClick={() => sendTrackingEvent({ event: 'directions_click', venue_id: venue.id })}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-110 active:scale-95"
    >
      <Navigation className="h-4 w-4" /> Directions
    </a>
  )
}
