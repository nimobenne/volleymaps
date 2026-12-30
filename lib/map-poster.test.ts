import { describe, expect, it } from 'vitest'
import poster from './map-poster.json'
import { posterPoint, type PosterFrame } from './map-poster'

describe('posterPoint', () => {
  it.each(['portrait', 'wide'] as PosterFrame[])('puts the centre in the middle of the %s frame, north up', frame => {
    const [lng, lat] = poster.center
    const { width, height } = poster[frame]
    expect(posterPoint(lng, lat, frame)).toEqual([width / 2, height / 2])
    expect(posterPoint(lng + 0.1, lat, frame)[0]).toBeGreaterThan(width / 2)
    expect(posterPoint(lng, lat + 0.1, frame)[1]).toBeLessThan(height / 2)
  })

  it('matches the map tile grid', () => {
    // At zoom 10 one 256px tile is 360 / 1024 degrees wide.
    const [lng, lat] = poster.center
    expect(posterPoint(lng + 360 / 1024, lat, 'portrait')[0]).toBe(poster.portrait.width / 2 + 256)
  })
})
