import { describe, it, expect } from 'vitest'
import { fanOffsets } from './fan'

describe('fanOffsets', () => {
  it('leaves a lone pin where it is', () => {
    const out = fanOffsets([{ id: 'a', lat: 43.66, lng: -79.3 }])
    expect(out.get('a')).toEqual([0, 0])
  })

  it('spreads a stack into a centred row', () => {
    const p = { lat: 43.662, lng: -79.303 }
    const out = fanOffsets([{ id: 'c', ...p }, { id: 'a', ...p }, { id: 'b', ...p }], 30)
    expect(out.get('a')).toEqual([-30, 0])
    expect(out.get('b')).toEqual([0, 0])
    expect(out.get('c')).toEqual([30, 0])
  })

  it('treats points within ~1 m as the same spot, and others separately', () => {
    const out = fanOffsets([
      { id: 'a', lat: 43.6596, lng: -79.312 },
      { id: 'b', lat: 43.659601, lng: -79.312001 },
      { id: 'c', lat: 43.67, lng: -79.4 },
    ], 30)
    expect(out.get('a')).toEqual([-15, 0])
    expect(out.get('b')).toEqual([15, 0])
    expect(out.get('c')).toEqual([0, 0])
  })

  it('uses a ring for big stacks, with no two pins on top of each other', () => {
    const pts = Array.from({ length: 6 }, (_, i) => ({ id: String(i), lat: 43.6, lng: -79.4 }))
    const offsets = [...fanOffsets(pts).values()].map(o => o.join(','))
    expect(new Set(offsets).size).toBe(6)
  })
})
