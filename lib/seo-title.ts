import type { VenueType } from '@/types'

export function buildVenueTitle(name: string, type: VenueType, city?: string): string {
  const typeLabel = type === 'beach' ? 'Beach' : type === 'grass' ? 'Grass' : 'Indoor'
  const suffix = `: ${typeLabel} Volleyball ${city?.trim() || 'Toronto'}`
  const maxNameLength = 60 - suffix.length
  const cleanName = name.trim()
  if (cleanName.length <= maxNameLength) return `${cleanName}${suffix}`

  const shortenedName = cleanName.slice(0, maxNameLength - 1).trimEnd()
  return `${shortenedName}…${suffix}`
}
