// Guard for coordinates typed into the admin forms. A pin in the wrong place is
// the hardest data error for a visitor to notice and the easiest to make here:
// swapped lat/lng, a dropped minus sign, or a copy-paste from the wrong venue.

// Generous Greater Toronto Area box (Burlington to Pickering, the lake to Newmarket).
const GTA = { minLat: 43.4, maxLat: 44.1, minLng: -79.95, maxLng: -78.9 }

export function coordsError(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return 'Lat/Lng must be valid numbers'
  if (lng >= GTA.minLat && lng <= GTA.maxLat && lat >= GTA.minLng && lat <= GTA.maxLng) {
    return 'Lat and Lng look swapped (Toronto is about 43.7, -79.4)'
  }
  if (lng > 0 && -lng >= GTA.minLng && -lng <= GTA.maxLng) return 'Lng should be negative (about -79.4 for Toronto)'
  if (lat < GTA.minLat || lat > GTA.maxLat || lng < GTA.minLng || lng > GTA.maxLng) {
    return 'That point is outside the Toronto area. Check the coordinates'
  }
  return null
}
