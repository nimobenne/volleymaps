import type { GameSession, Venue } from '@/types'
import type { VenueSessionState } from './venue-sessions'
import { formatVenueDate } from './venue-sessions'

export function buildVenueSummary(
  venue: Venue,
  sessions: GameSession[],
  state: VenueSessionState = 'current',
  stateDate?: string,
): string {
  const sentences: string[] = []
  const types = { indoor: 'indoor', beach: 'beach', grass: 'grass' } as const
  const venueType = types[venue.type]
  const location = [venue.address?.trim(), venue.city?.trim()].filter(Boolean).join(', ')
  if (venueType && location) {
    const article = venueType === 'indoor' ? 'an' : 'a'
    sentences.push(`${venue.name} is ${article} ${venueType} volleyball venue at ${location}.`)
  } else if (venueType) {
    const article = venueType === 'indoor' ? 'an' : 'a'
    sentences.push(`${venue.name} is ${article} ${venueType} volleyball venue.`)
  } else if (location) {
    sentences.push(`${venue.name} is located at ${location}.`)
  }

  const recurring = sessions.filter(session => session.recurring)
  if (state === 'upcoming' && stateDate) {
    sentences.push(`Sessions start ${formatVenueDate(stateDate)}.`)
  } else if (state === 'ended') {
    sentences.push(stateDate
      ? `No sessions are listed right now; last season ran until ${formatVenueDate(stateDate)}.`
      : 'No sessions are listed right now.')
  } else if (state === 'empty') {
    sentences.push('No sessions are listed right now.')
  }
  if (recurring.length && state === 'ended') {
    sentences.push(`Last season had ${recurring.length} recurring ${recurring.length === 1 ? 'session' : 'sessions'} each week.`)
  } else if (recurring.length && state === 'current') {
    sentences.push(`It has ${recurring.length} recurring ${recurring.length === 1 ? 'session' : 'sessions'} listed each week.`)
  } else if (sessions.length && state === 'current') {
    sentences.push(`${sessions.length} ${sessions.length === 1 ? 'session is' : 'sessions are'} listed now.`)
  }

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const scheduleByDay = new Map<number, Set<string>>()
  for (const session of state === 'current' || state === 'ended' ? recurring : []) {
    const day = session.day_of_week
    const start = formatTime(session.start_time)
    const end = formatTime(session.end_time)
    if (day == null || !dayNames[day] || !start || !end) continue
    const windows = scheduleByDay.get(day) ?? new Set<string>()
    windows.add(`${start}–${end}`)
    scheduleByDay.set(day, windows)
  }
  if (scheduleByDay.size) {
    const schedule = [...scheduleByDay.entries()]
      .sort(([dayA], [dayB]) => dayA - dayB)
      .map(([day, windows]) => `${dayNames[day]} at ${[...windows].sort().join(' and ')}`)
    sentences.push(`${state === 'ended' ? "Last season's" : 'Listed'} recurring sessions ${state === 'ended' ? 'ran' : 'run'} ${schedule.join('; ')}.`)
  } else {
    const days = [...new Set(recurring.map(session => session.day_of_week).filter((day): day is number => day != null && Boolean(dayNames[day])))].sort((a, b) => a - b)
    if (days.length) sentences.push(`Listed recurring days are ${days.map(day => dayNames[day]).join(', ')}.`)
  }

  const skillLabels: Record<string, string> = {
    all: 'all levels', beginner: 'beginner', intermediate: 'intermediate', competitive: 'competitive',
  }
  const skills = [...new Set(sessions.map(session => skillLabels[session.skill_level]).filter(Boolean))]
  if (skills.length) {
    const skillText = skills.length === 1 ? skills[0] : `${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}`
    sentences.push(`Listed skill levels include ${skillText}.`)
  }

  const costTypes = new Set(sessions.map(session => session.cost_type).filter(type => type === 'free' || type === 'paid'))
  const allFree = sessions.length > 0 && sessions.every(session => session.cost_type === 'free')
  const allPaid = sessions.length > 0 && sessions.every(session => session.cost_type === 'paid')
  if (allFree) sentences.push('All listed sessions are free.')
  else if (allPaid) sentences.push('All listed sessions are paid.')
  else if (costTypes.size === 2) sentences.push('Both free and paid sessions are listed.')
  else if (costTypes.has('free')) sentences.push('Some sessions are listed as free.')
  else if (costTypes.has('paid')) sentences.push('Some sessions are listed as paid.')
  if (sessions.some(session => session.cost_type === 'registration')) {
    sentences.push('Some sessions list registration as required.')
  }

  if (venue.website || sessions.some(session => session.contact_link)) {
    sentences.push('An organiser link is available.')
  }
  return sentences.join(' ')
}

export function getNearestVenues(origin: Venue, venues: Venue[], limit = 4): Venue[] {
  if (!Number.isFinite(origin.lat) || !Number.isFinite(origin.lng)) return []
  return venues
    .filter(venue => venue.id !== origin.id && venue.approved && Number.isFinite(venue.lat) && Number.isFinite(venue.lng))
    .map(venue => ({ venue, distance: haversineDistance(origin.lat, origin.lng, venue.lat, venue.lng) }))
    .sort((a, b) => a.distance - b.distance || a.venue.name.localeCompare(b.venue.name))
    .slice(0, Math.max(0, Math.min(5, Math.floor(limit))))
    .map(({ venue }) => venue)
}

function formatTime(value: string | undefined): string | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? '')
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  const period = hour < 12 ? 'AM' : 'PM'
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${period}`
}

function haversineDistance(latA: number, lngA: number, latB: number, lngB: number): number {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const deltaLat = radians(latB - latA)
  const deltaLng = radians(lngB - lngA)
  const value = Math.sin(deltaLat / 2) ** 2
    + Math.cos(radians(latA)) * Math.cos(radians(latB)) * Math.sin(deltaLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

// Meta descriptions stay within the 160 characters search results show; the long summary is for the page body.
export function buildVenueMetaDescription(
  venue: Venue,
  state: VenueSessionState,
  facts: { sessions?: number; days?: string; cost?: string; date?: string } = {},
): string {
  const type = venue.type === 'beach' ? 'Beach' : venue.type === 'grass' ? 'Grass' : 'Indoor'
  const parts = [`${type} pickup volleyball at ${venue.name}, ${venue.city?.trim() || 'Toronto'}.`]
  if (state === 'current' && facts.sessions) {
    parts.push(`${facts.sessions} session${facts.sessions === 1 ? '' : 's'} a week${facts.days ? ` (${facts.days})` : ''}.`)
    if (facts.cost) parts.push(`${facts.cost}.`)
  } else if (state === 'upcoming' && facts.date) {
    parts.push(`Sessions start ${formatVenueDate(facts.date)}.`)
  } else if (state === 'ended') {
    parts.push(facts.date ? `No sessions right now; last season ended ${formatVenueDate(facts.date)}.` : 'No sessions listed right now.')
  } else {
    parts.push('No sessions listed right now.')
  }
  const text = parts.join(' ')
  for (const tail of [' Times, prices and directions.', ' Times and directions.']) {
    if ((text + tail).length <= 160) return text + tail
  }
  return text.length <= 160 ? text : `${text.slice(0, 157).trimEnd()}...`
}
