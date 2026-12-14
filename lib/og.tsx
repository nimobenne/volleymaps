/* eslint-disable @next/next/no-img-element -- Satori (ImageResponse) renders plain <img>, not next/image */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import brand from './brand.json'

// Shared 1200×630 share-card renderer for the site and every venue page.
// Fonts are Barlow Condensed (SIL OFL), vendored in assets/fonts because Satori
// cannot read woff2 and node_modules is not in the server bundle.

export const OG_SIZE = { width: 1200, height: 630 }
const C = brand.colors

// Satori ignores 8-digit hex, so translucent colours go through rgba().
const rgba = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`

const fonts = Promise.all([
  readFile(join(process.cwd(), 'assets/fonts/barlow-condensed-latin-800-italic.woff')),
  readFile(join(process.cwd(), 'assets/fonts/barlow-condensed-latin-600-normal.woff')),
  readFile(join(process.cwd(), 'public/brand/volleymaps-mark.svg'), 'base64'),
])

interface OgOptions {
  kicker: string
  title: string
  subtitle: string
  accent?: string
  chips?: string[]
}

export async function renderOg({ kicker, title, subtitle, accent = C.amber, chips = [] }: OgOptions) {
  const [display, body, mark] = await fonts
  const titleSize = title.length > 34 ? 76 : title.length > 22 ? 92 : 112

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '64px 72px', background: C.charcoal, color: C.cream, fontFamily: 'Barlow', position: 'relative',
        }}
      >
        {/* floodlight + court lines */}
        <div style={{ position: 'absolute', top: 0, left: 0, width: OG_SIZE.width, height: OG_SIZE.height, display: 'flex', backgroundImage: `radial-gradient(circle at 80% 10%, ${rgba(accent, 0.32)} 0%, ${rgba(accent, 0)} 55%)` }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 590, height: 2, display: 'flex', background: rgba(C.cream, 0.08) }} />
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: 860, width: 2, display: 'flex', background: rgba(C.cream, 0.06) }} />
        <img src={`data:image/svg+xml;base64,${mark}`} width={330} height={330} style={{ position: 'absolute', right: 70, top: 120 }} alt="" />

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img src={`data:image/svg+xml;base64,${mark}`} width={56} height={56} alt="" />
          <div style={{ display: 'flex', fontSize: 44, fontStyle: 'italic', fontWeight: 800, letterSpacing: 1 }}>
            <span>VOLLEY</span><span style={{ color: C.amber }}>MAPS</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 760 }}>
          <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, letterSpacing: 6, textTransform: 'uppercase', color: accent }}>{kicker}</div>
          <div style={{ display: 'flex', fontSize: titleSize, fontStyle: 'italic', fontWeight: 800, lineHeight: 0.92, textTransform: 'uppercase', marginTop: 10 }}>
            {title}
          </div>
          <div style={{ display: 'flex', fontSize: 30, fontWeight: 600, color: rgba(C.cream, 0.67), marginTop: 18 }}>{subtitle}</div>
          {chips.length > 0 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              {chips.map(c => (
                <div key={c} style={{ display: 'flex', fontSize: 22, fontWeight: 600, padding: '6px 16px', borderRadius: 999, background: rgba(C.cream, 0.07), border: `2px solid ${rgba(C.cream, 0.13)}` }}>{c}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Barlow', data: display, style: 'italic', weight: 800 },
        { name: 'Barlow', data: body, style: 'normal', weight: 600 },
      ],
    },
  )
}
