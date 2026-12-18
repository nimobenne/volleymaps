import { describe, expect, it } from 'vitest'
import { serializeJsonLd } from './json-ld'

describe('serializeJsonLd', () => {
  it('escapes less-than characters to prevent script tag termination', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)</script>' }))
      .toBe('{"name":"\\u003c/script>\\u003cscript>alert(1)\\u003c/script>"}')
  })
})
