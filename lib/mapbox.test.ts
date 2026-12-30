import { describe, it, expect } from 'vitest'
import { CLUSTER_MAX_ZOOM, SELECT_ZOOM } from './mapbox'

describe('SELECT_ZOOM', () => {
  // The map clusters by whole zoom levels, so 13.6 still counted as 13 and hid the picked pin (#19).
  it('lands on a zoom level where no pin is clustered', () => {
    expect(Math.floor(SELECT_ZOOM)).toBeGreaterThan(CLUSTER_MAX_ZOOM)
  })
})
