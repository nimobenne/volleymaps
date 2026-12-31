import { GameSession, Venue } from '@/types'
import { SITE_URL } from '@/lib/site'
import { torontoOffset } from '@/lib/schedule'
import { nextUnfinished } from '@/lib/sessions'

const BY_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** Links for the next real game; null when there is none to put in a calendar. */
export function buildCalendarUrls(session: GameSession, venue: Venue) {
  const next = nextUnfinished(session)
  if (!next) return null
  const dateStr = next.date

  let rrule: string | null = null
  if (session.recurring && session.day_of_week != null) {
    rrule = `RRULE:FREQ=WEEKLY;BYDAY=${BY_DAY[session.day_of_week]}`
    if (session.season_end) {
      // UNTIL has to be in UTC: the last second of the season's last day in Toronto.
      const until = new Date(`${session.season_end}T23:59:59${torontoOffset(session.season_end)}`)
      rrule += `;UNTIL=${until.toISOString().replace(/[-:]|\.\d{3}/g, '')}`
    }
  }

  const startDt = `${dateStr.replace(/-/g, '')}T${session.start_time.slice(0, 5).replace(':', '')}00`
  const endDt   = `${dateStr.replace(/-/g, '')}T${session.end_time.slice(0, 5).replace(':', '')}00`
  const location = `${venue.address}, ${venue.city || 'Toronto'}`
  const details  = [
    session.notes,
    session.contact_link ? `Register: ${session.contact_link}` : null,
    `Powered by VolleyMaps — ${SITE_URL.replace(/^https?:\/\//, '')}`,
  ].filter(Boolean).join('\n')

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: session.title,
    dates: `${startDt}/${endDt}`,
    ctz: 'America/Toronto',
    details,
    location,
  })
  if (rrule) params.set('recur', rrule)
  const googleUrl = `https://calendar.google.com/calendar/render?${params}`

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VolleyMaps//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    // Keep the UID host fixed even if SITE_URL changes: a new UID duplicates the event in calendars that already imported it.
    `UID:${session.id}@volleymaps.vercel.app`,
    `DTSTART;TZID=America/Toronto:${startDt}`,
    `DTEND;TZID=America/Toronto:${endDt}`,
    `SUMMARY:${session.title}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${details.replace(/\n/g, '\\n')}`,
    rrule,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n')

  const icsUri = `data:text/calendar;charset=utf8,${encodeURIComponent(icsLines)}`

  return { googleUrl, icsUri }
}
