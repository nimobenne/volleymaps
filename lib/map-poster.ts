import poster from './map-poster.json'

export type PosterFrame = 'portrait' | 'wide'

const worldPoint = (lng: number, lat: number, zoom: number) => {
  const size = 256 * 2 ** zoom
  const sin = Math.sin((lat * Math.PI) / 180)
  return [((lng + 180) / 360) * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size]
}

/** Where a coordinate falls on the still map, in the frame's own pixels. */
export function posterPoint(lng: number, lat: number, frame: PosterFrame): [number, number] {
  const { zoom, width, height } = poster[frame]
  const [x, y] = worldPoint(lng, lat, zoom)
  const [cx, cy] = worldPoint(poster.center[0], poster.center[1], zoom)
  // Rounded so the server and the browser print the same markup.
  return [Math.round(x - cx + width / 2), Math.round(y - cy + height / 2)]
}
