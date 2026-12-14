// Builds the whole VolleyMaps brand kit from one source: lib/brand.json.
//
//   npm run brand
//
// Writes (all committed, nothing generated at runtime):
//   public/brand/*.svg        mark, wordmark and lockups (text outlined, so they
//                             render the same everywhere without the font)
//   public/brand/*.png        raster exports of the same
//   app/favicon.ico           16/32/48, PNG-in-ICO
//   app/icon.png              256, rounded tile
//   app/apple-icon.png        180, square + opaque (iOS applies its own mask)
//   public/icon-512.png       512, maskable (mark inside the 80% safe zone)
//
// Replaces scripts/make-icons.py: one Node toolchain, and the mark here is the
// exact geometry the React <LogoMark> draws.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import sharp from 'sharp'

const require = createRequire(import.meta.url)
const opentype = require('opentype.js')

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const B = JSON.parse(readFileSync(join(ROOT, 'lib/brand.json'), 'utf8'))
const C = B.colors
const OUT = join(ROOT, 'public/brand')
mkdirSync(OUT, { recursive: true })

const fontBuf = readFileSync(require.resolve('@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff'))
// Node pools small Buffers, so hand opentype an ArrayBuffer of exactly this file.
const font = opentype.parse(fontBuf.buffer.slice(fontBuf.byteOffset, fontBuf.byteOffset + fontBuf.byteLength))

// ─── Mark ────────────────────────────────────────────────────────────────────
// variant: 'color' (amber gradient pin, charcoal ball, amber seams)
//          'mono'  (single ink colour, ball knocked out)
function seamPaths() {
  return B.seamRotations
    .map(r => `<g transform="rotate(${r})">${B.seamArcs.map(a => `<circle cx="0" cy="${a.cy}" r="${a.r}"/>`).join("")}</g>`)
    .join('')
}

function markGroup({ variant = 'color', ink = C.charcoal, id = 'vm' } = {}) {
  const ball = `<circle cx="${B.ball.cx}" cy="${B.ball.cy}" r="${B.ball.r}"/>`
  const seams = `<g clip-path="url(#${id}-c)"><g transform="${B.seamTransform}" fill="none" stroke-width="${B.seamStroke}" stroke-linecap="round" STROKE>${seamPaths()}</g></g>`
  const clip = `<clipPath id="${id}-c">${ball}</clipPath>`
  if (variant === 'mono') {
    return `
  <defs>${clip}<mask id="${id}-m"><rect width="64" height="64" fill="#fff"/>
    <circle cx="${B.ball.cx}" cy="${B.ball.cy}" r="${B.ball.r}" fill="#000"/>
    ${seams.replace('STROKE', 'stroke="#fff"')}
  </mask></defs>
  <path d="${B.pin}" fill="${ink}" mask="url(#${id}-m)"/>`
  }
  return `
  <defs>${clip}
    <linearGradient id="${id}-g" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="${C.amberLight}"/>
      <stop offset="0.55" stop-color="${C.amber}"/>
      <stop offset="1" stop-color="${C.amberDeep}"/>
    </linearGradient>
  </defs>
  <path d="${B.pin}" fill="url(#${id}-g)"/>
  <circle cx="${B.ball.cx}" cy="${B.ball.cy}" r="${B.ball.r}" fill="${C.charcoal}"/>
  ${seams.replace('STROKE', `stroke="${C.amber}"`)}`
}

const svg = (w, h, body, vb = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}\n</svg>\n`

// ─── Wordmark (outlined Barlow Condensed 800 italic) ─────────────────────────
function wordmarkPaths(size, x, baseline, { volley, maps }) {
  const track = size * 0.01
  let cursor = x
  const parts = []
  for (const [text, fill] of [['VOLLEY', volley], ['MAPS', maps]]) {
    let d = ''
    for (const ch of text) {
      const glyph = font.charToGlyph(ch)
      d += glyph.getPath(cursor, baseline, size).toPathData(2)
      cursor += (glyph.advanceWidth / font.unitsPerEm) * size + track
    }
    parts.push(`<path fill="${fill}" d="${d}"/>`)
  }
  return { body: parts.join(''), width: cursor - x - track }
}

function capHeight(size) {
  const g = font.charToGlyph('V').getBoundingBox()
  return ((g.y2 - g.y1) / font.unitsPerEm) * size
}

const ON_DARK = { volley: C.cream, maps: C.amber }
const ON_LIGHT = { volley: C.charcoal, maps: C.amberDeep }

function wordmarkSvg(colors) {
  const size = 100
  const cap = capHeight(size)
  const pad = 4
  const { body, width } = wordmarkPaths(size, pad, pad + cap, colors)
  return svg(Math.ceil(width + pad * 2 + 6), Math.ceil(cap + pad * 2), body)
}

function lockupSvg(colors, markVariant, ink) {
  const size = 100
  const cap = capHeight(size)
  const markH = cap * 1.55
  const scale = markH / 64
  const gap = cap * 0.32
  const markW = 64 * scale
  const h = markH
  const baseline = h / 2 + cap / 2 - cap * 0.02
  const { body, width } = wordmarkPaths(size, markW + gap, baseline, colors)
  const w = Math.ceil(markW + gap + width + 6)
  return svg(w, Math.ceil(h), `<g transform="scale(${scale.toFixed(4)})">${markGroup({ variant: markVariant, ink, id: 'lk' })}</g>${body}`)
}

function stackedSvg(colors) {
  const size = 100
  const cap = capHeight(size)
  const { body, width } = wordmarkPaths(size, 0, 0, colors)
  const markH = cap * 2.3
  const scale = markH / 64
  const w = Math.ceil(Math.max(width, 64 * scale) + 8)
  const gap = cap * 0.35
  const h = Math.ceil(markH + gap + cap + 8)
  const mx = (w - 64 * scale) / 2
  const tx = (w - width) / 2
  return svg(w, h,
    `<g transform="translate(${mx.toFixed(2)} 4) scale(${scale.toFixed(4)})">${markGroup({ id: 'st' })}</g>` +
    `<g transform="translate(${tx.toFixed(2)} ${(4 + markH + gap + cap).toFixed(2)})">${body}</g>`)
}

// App tile: charcoal with a floodlight glow behind the mark.
function appIconSvg({ rounded = true, safe = 0.74 } = {}) {
  const s = 1024
  const markPx = s * safe
  const scale = markPx / 64
  const off = (s - markPx) / 2
  const r = rounded ? 224 : 0
  return svg(s, s, `
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.18" r="0.85">
      <stop offset="0" stop-color="${C.amber}" stop-opacity="0.32"/>
      <stop offset="0.55" stop-color="${C.amber}" stop-opacity="0.05"/>
      <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${r}" fill="${C.charcoal}"/>
  <rect width="${s}" height="${s}" rx="${r}" fill="url(#glow)"/>
  <g transform="translate(${off} ${off + markPx * 0.02}) scale(${scale})">${markGroup({ id: 'ai' })}</g>`)
}

// ─── ICO (PNG entries) ───────────────────────────────────────────────────────
function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = header.length
  pngs.forEach(({ size, buf }, i) => {
    const o = 6 + i * 16
    header.writeUInt8(size >= 256 ? 0 : size, o)
    header.writeUInt8(size >= 256 ? 0 : size, o + 1)
    header.writeUInt16LE(1, o + 4)
    header.writeUInt16LE(32, o + 6)
    header.writeUInt32LE(buf.length, o + 8)
    header.writeUInt32LE(offset, o + 12)
    offset += buf.length
  })
  return Buffer.concat([header, ...pngs.map(p => p.buf)])
}

const png = (svgText, width, height = width) =>
  sharp(Buffer.from(svgText), { density: 300 }).resize(width, height).png({ compressionLevel: 9 }).toBuffer()

// ─── Write everything ────────────────────────────────────────────────────────
const files = {
  'volleymaps-mark.svg': svg(64, 64, markGroup()),
  'volleymaps-mark-mono-dark.svg': svg(64, 64, markGroup({ variant: 'mono', ink: C.charcoal })),
  'volleymaps-mark-mono-light.svg': svg(64, 64, markGroup({ variant: 'mono', ink: C.cream })),
  'volleymaps-wordmark-on-dark.svg': wordmarkSvg(ON_DARK),
  'volleymaps-wordmark-on-light.svg': wordmarkSvg(ON_LIGHT),
  'volleymaps-lockup-on-dark.svg': lockupSvg(ON_DARK, 'color'),
  'volleymaps-lockup-on-light.svg': lockupSvg(ON_LIGHT, 'color'),
  'volleymaps-lockup-mono-light.svg': lockupSvg({ volley: C.cream, maps: C.cream }, 'mono', C.cream),
  'volleymaps-lockup-stacked-on-dark.svg': stackedSvg(ON_DARK),
  'volleymaps-app-icon.svg': appIconSvg(),
}
for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, name), text)

const rounded = appIconSvg()
const square = appIconSvg({ rounded: false })
const maskable = appIconSvg({ rounded: false, safe: 0.58 })
// Tab-size favicon: the mark nearly fills the tile so it survives 16px.
const favicon = appIconSvg({ safe: 0.9 })

writeFileSync(join(OUT, 'volleymaps-mark-512.png'), await png(files['volleymaps-mark.svg'], 512))
writeFileSync(join(OUT, 'volleymaps-app-icon-1024.png'), await png(rounded, 1024))
const lockup = files['volleymaps-lockup-on-dark.svg']
const [, lw, lh] = lockup.match(/width="(\d+)" height="(\d+)"/)
writeFileSync(join(OUT, 'volleymaps-lockup-on-dark-1600.png'), await png(lockup, 1600, Math.round((1600 * lh) / lw)))
const lockupLight = files['volleymaps-lockup-on-light.svg']
const [, llw, llh] = lockupLight.match(/width="(\d+)" height="(\d+)"/)
writeFileSync(join(OUT, 'volleymaps-lockup-on-light-1600.png'), await png(lockupLight, 1600, Math.round((1600 * llh) / llw)))

writeFileSync(join(ROOT, 'app/icon.png'), await png(rounded, 256))
writeFileSync(join(ROOT, 'app/apple-icon.png'), await png(square, 180))
writeFileSync(join(ROOT, 'public/icon-512.png'), await png(maskable, 512))
writeFileSync(
  join(ROOT, 'app/favicon.ico'),
  ico(await Promise.all([16, 32, 48].map(async size => ({ size, buf: await png(favicon, size) })))),
)

console.log(`brand kit: ${Object.keys(files).length} SVGs + PNGs + icons written`)
