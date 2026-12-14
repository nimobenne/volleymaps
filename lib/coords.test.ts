import { describe, it, expect } from 'vitest'
import { coordsError } from './coords'

describe('coordsError', () => {
  it('accepts Toronto venues', () => {
    expect(coordsError(43.6532, -79.3832)).toBeNull()
    expect(coordsError(43.7615, -79.2286)).toBeNull() // Scarborough
  })
  it('rejects non-numbers', () => {
    expect(coordsError(NaN, -79.4)).toMatch(/valid numbers/)
  })
  it('catches swapped lat/lng', () => {
    expect(coordsError(-79.3832, 43.6532)).toMatch(/swapped/)
  })
  it('catches a dropped minus sign', () => {
    expect(coordsError(43.6532, 79.3832)).toMatch(/negative/)
  })
  it('rejects points outside the GTA', () => {
    expect(coordsError(45.4215, -75.6972)).toMatch(/outside/) // Ottawa
    expect(coordsError(0, 0)).toMatch(/outside/)
  })
})
