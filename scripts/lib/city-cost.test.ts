import { describe, expect, it } from 'vitest'
import { cityCost } from './city-cost.mjs'

const cost = (locationId: string, ageMax: number | null = null, needsBooking = false) =>
  cityCost({ locationId, ageMax, needsBooking })
const FEE = { cost_type: 'paid', cost_label: 'City fee' }
const FREE = { cost_type: 'free', cost_label: null }

describe('cityCost', () => {
  it('charges adults outside the Free Centres', () => {
    expect(cost('3858')).toEqual(FEE) // Rouge Valley, 16 and up
    expect(cost('703', 64)).toEqual(FEE)
    expect(cost('3643', null, true)).toEqual(FEE) // Canoe Landing, bookable
  })
  it('is free for every age at a Free Centre', () => {
    expect(cost('451')).toEqual(FREE) // Wellesley
    expect(cost('3501', null, true)).toEqual({ cost_type: 'free', cost_label: 'Free · book' }) // York
  })
  it('is free for youth programs everywhere', () => {
    expect(cost('703', 24)).toEqual(FREE) // Northwood, 17 to 24
  })
})
