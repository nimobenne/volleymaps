import { describe, expect, it } from 'vitest'
import { buildVenueTitle } from './seo-title'

describe('buildVenueTitle', () => {
  it('uses an absolute title pattern that fits within 60 characters', () => {
    expect(buildVenueTitle('Adam Beck Community Centre', 'indoor'))
      .toBe('Adam Beck Community Centre: Indoor Volleyball Toronto')
  })

  it('shortens long venue names without exceeding the title limit', () => {
    const title = buildVenueTitle('A Very Long Community Recreation Centre Name in Toronto', 'indoor')

    expect(title.length).toBeLessThanOrEqual(60)
    expect(title).toMatch(/…: Indoor Volleyball Toronto$/)
  })

  it('names the venue city when it is not Toronto', () => {
    expect(buildVenueTitle('Javelin Sports', 'indoor', 'Mississauga'))
      .toBe('Javelin Sports: Indoor Volleyball Mississauga')
  })
})
