// Several organizers can list the same public court (three at Woodbine Beach share
// one coordinate). Clustering stops at zoom 13, after which identical points
// would render as one stack of markers where only the top pin is clickable.
// fanOffsets spreads each stack out in screen pixels, so it stays readable at
// any zoom while the shared coordinate itself stays untouched.

export type Point = { id: string; lat: number; lng: number }
export type PixelOffset = [number, number]

// ~1 m: anything closer than this reads as the same spot on the map.
const key = (p: Point) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`

export function fanOffsets(points: Point[], spacing = 36): Map<string, PixelOffset> {
  const groups = new Map<string, Point[]>()
  for (const p of points) {
    const k = key(p)
    const g = groups.get(k)
    if (g) g.push(p)
    else groups.set(k, [p])
  }

  const out = new Map<string, PixelOffset>()
  for (const group of groups.values()) {
    // Sort so a venue keeps its slot when the filters change the stack.
    const sorted = [...group].sort((a, b) => a.id.localeCompare(b.id))
    const n = sorted.length
    sorted.forEach((p, i) => {
      if (n === 1) {
        out.set(p.id, [0, 0])
      } else if (n <= 4) {
        // A row centred on the true spot.
        out.set(p.id, [Math.round((i - (n - 1) / 2) * spacing), 0])
      } else {
        // A ring, for the rare bigger stack.
        const r = (spacing * n) / (2 * Math.PI)
        const a = (2 * Math.PI * i) / n - Math.PI / 2
        out.set(p.id, [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))])
      }
    })
  }
  return out
}
