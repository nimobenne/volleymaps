/* eslint-disable @next/next/no-img-element -- brand assets are shown as the exact downloadable files */
import type { Metadata } from 'next'
import { Download, Check, X } from 'lucide-react'
import brand from '@/lib/brand.json'
import LogoMark from '@/components/brand/LogoMark'
import Wordmark from '@/components/brand/Wordmark'
import CopyColor from '@/components/brand/CopyColor'
import Reveal from '@/components/Reveal'

export const metadata: Metadata = {
  title: 'Brand & Press Kit',
  description: 'VolleyMaps logos, colours, type and voice. Download the mark, wordmark, lockups and app icon.',
  alternates: { canonical: '/brand' },
}

const C = brand.colors

const ASSETS = [
  { file: 'volleymaps-lockup-on-dark.svg', label: 'Lockup · on dark', bg: 'dark' },
  { file: 'volleymaps-lockup-on-light.svg', label: 'Lockup · on light', bg: 'light' },
  { file: 'volleymaps-lockup-stacked-on-dark.svg', label: 'Stacked lockup', bg: 'dark' },
  { file: 'volleymaps-mark.svg', label: 'Mark · colour', bg: 'dark' },
  { file: 'volleymaps-mark-mono-light.svg', label: 'Mark · mono light', bg: 'dark' },
  { file: 'volleymaps-mark-mono-dark.svg', label: 'Mark · mono dark', bg: 'light' },
  { file: 'volleymaps-wordmark-on-dark.svg', label: 'Wordmark · on dark', bg: 'dark' },
  { file: 'volleymaps-app-icon.svg', label: 'App icon', bg: 'dark' },
] as const

const PNGS = [
  ['volleymaps-lockup-on-dark-1600.png', 'Lockup on dark, 1600px'],
  ['volleymaps-lockup-on-light-1600.png', 'Lockup on light, 1600px'],
  ['volleymaps-mark-512.png', 'Mark, 512px'],
  ['volleymaps-app-icon-1024.png', 'App icon, 1024px'],
]

const PALETTE = [
  { name: 'Court Amber', hex: C.amber, role: 'Primary. The ball, every call to action, "Maps".', text: C.charcoal },
  { name: 'Floodlight', hex: C.amberLight, role: 'Highlights and the top of the mark gradient.', text: C.charcoal },
  { name: 'Ember', hex: C.amberDeep, role: 'Gradient base; amber text on light backgrounds.', text: C.cream },
  { name: 'Night Court', hex: C.charcoal, role: 'Background. Warm charcoal, never pure black.', text: C.cream },
  { name: 'Chalk', hex: C.cream, role: 'Text on dark; "Volley" in the wordmark.', text: C.charcoal },
]

const TYPE_COLORS = [
  { name: 'Beach', hex: C.beach },
  { name: 'Indoor', hex: C.indoor },
  { name: 'Grass', hex: C.grass },
  { name: 'Live', hex: C.live },
  { name: 'Soon', hex: C.soon },
]

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <Reveal className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">{kicker}</p>
      <h2 className="mt-1 font-display text-3xl font-extrabold uppercase italic tracking-wide md:text-4xl">{title}</h2>
    </Reveal>
  )
}

export default function BrandPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border grain">
        <div aria-hidden className="absolute inset-0 floodlight" />
        <div aria-hidden className="absolute inset-0 court-lines" />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-16 pt-16 text-center md:pb-24 md:pt-24">
          <Reveal>
            <LogoMark animate="loop" className="h-28 w-28 drop-shadow-[0_20px_40px_rgb(245_165_36/0.35)] md:h-36 md:w-36" title="VolleyMaps mark" />
          </Reveal>
          <Reveal delay={0.05}>
            <div aria-hidden className="mx-auto mt-2 h-2 w-14 rounded-full bg-black/50 blur-[3px]" />
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-6"><Wordmark className="text-6xl md:text-8xl" /></h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-4 font-display text-lg font-bold uppercase italic tracking-[0.25em] text-muted-foreground">Find your next game</p>
          </Reveal>
          <Reveal delay={0.22} className="mt-8 flex flex-wrap justify-center gap-2">
            <a href="#downloads" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-110">
              <Download className="h-4 w-4" /> Download assets
            </a>
            <a href="#palette" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold transition-colors hover:bg-muted">
              Colours & type
            </a>
          </Reveal>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-24 px-4 pb-28 pt-16">
        {/* The idea */}
        <section>
          <SectionTitle kicker="01 · The mark" title="A pin with a ball for a head" />
          <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-center">
            <Reveal className="relative grid aspect-square place-items-center overflow-hidden rounded-3xl border border-border bg-card">
              <div aria-hidden className="absolute inset-0 court-lines" />
              <LogoMark animate="hover" className="h-44 w-44 cursor-pointer" />
            </Reveal>
            <Reveal delay={0.08} className="space-y-4 text-sm leading-relaxed text-muted-foreground">
              <p><strong className="text-foreground">Volley + Maps in one shape.</strong> The map pin says where; the volleyball in its head says what. The three panel groups are concentric arcs, tilted 14° so the ball reads as in motion.</p>
              <p>The pin runs on an amber gradient (Floodlight to Ember) like a ball under court lights. The ball itself is Night Court, so the mark holds on dark and light backgrounds alike.</p>
              <p>Hover the mark: it hops and the ball spins. The same motion is the loading state across the site.</p>
              <ul className="grid gap-2 pt-2 text-foreground">
                {[
                  'Clear space: half the pin width on every side.',
                  'Minimum size: 16px for the mark, 96px wide for the lockup.',
                  'Use the mono marks on photos or single-colour print.',
                ].map(t => <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-live" />{t}</li>)}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* Don'ts */}
        <section>
          <SectionTitle kicker="02 · Usage" title="Keep it on the court" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Recolour the pin', style: { filter: 'hue-rotate(160deg)' } },
              { label: 'Stretch or squash', style: { transform: 'scaleX(1.45)' } },
              { label: 'Rotate the pin', style: { transform: 'rotate(35deg)' } },
              { label: 'Busy backgrounds', style: {}, busy: true },
            ].map(({ label, style, busy }, i) => (
              <Reveal key={label} delay={i * 0.04} className="rounded-2xl border border-border bg-card p-3">
                <div
                  className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl"
                  style={busy ? { background: 'repeating-linear-gradient(45deg, #F5A524 0 10px, #3B6CF6 10px 20px)' } : { background: 'oklch(0.15 0.008 65)' }}
                >
                  <span style={style} className="block"><LogoMark className="h-14 w-14" /></span>
                  <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-destructive"><X className="h-3 w-3 text-white" /></span>
                </div>
                <p className="mt-2 text-xs font-semibold">Don&apos;t: {label.toLowerCase()}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Palette */}
        <section id="palette" className="scroll-mt-20">
          <SectionTitle kicker="03 · Colour" title="Court Lights palette" />
          <div className="grid gap-3 md:grid-cols-5">
            {PALETTE.map(({ name, hex, role, text }, i) => (
              <Reveal key={name} delay={i * 0.04} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="flex h-28 items-end p-3 md:h-36" style={{ backgroundColor: hex, color: text }}>
                  <span className="font-display text-xl font-extrabold uppercase italic leading-none">{name}</span>
                </div>
                <div className="p-3">
                  <CopyColor value={hex} />
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{role}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-4 rounded-2xl border border-border bg-card p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Signal colours: venue types and game status</p>
            <div className="flex flex-wrap gap-4">
              {TYPE_COLORS.map(({ name, hex }) => (
                <div key={name} className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full ring-2 ring-white/10" style={{ backgroundColor: hex }} />
                  <span className="text-sm font-semibold">{name}</span>
                  <CopyColor value={hex} />
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* Type */}
        <section>
          <SectionTitle kicker="04 · Type" title="Loud headlines, quiet details" />
          <div className="grid gap-3 md:grid-cols-2">
            <Reveal className="rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Display · Barlow Condensed 800 Italic</p>
              <p className="mt-3 font-display text-6xl font-extrabold uppercase italic leading-[0.9]">Game on<br /><span className="text-primary">tonight</span></p>
              <p className="mt-4 text-sm text-muted-foreground">Headlines, the wordmark, times on the up-next card. Always uppercase, always leaning forward.</p>
            </Reveal>
            <Reveal delay={0.06} className="rounded-2xl border border-border bg-card p-6">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Text · DM Sans</p>
              <p className="mt-3 text-2xl font-bold">7:30 PM – 9:30 PM</p>
              <p className="mt-1 text-base">Wallace Emerson Community Recreation Centre · Indoor</p>
              <p className="mt-1 text-sm text-muted-foreground">Free drop-in. Bring indoor shoes; nets go up at 7:15.</p>
              <p className="mt-4 text-sm text-muted-foreground">Everything you read at a glance: times, venues, notes, buttons.</p>
            </Reveal>
          </div>
        </section>

        {/* Map language */}
        <section>
          <SectionTitle kicker="05 · On the map" title="Pins, clusters, live" />
          <Reveal className="grid gap-6 rounded-3xl border border-border bg-[#ece7df] p-8 text-[#1C1917] md:grid-cols-4">
            {(['beach', 'indoor', 'grass'] as const).map(type => (
              <div key={type} className="flex flex-col items-center gap-3">
                <svg viewBox="0 0 36 44" className="h-14 w-12 drop-shadow-md">
                  <path d="M18 43S2 27.4 2 16a16 16 0 0 1 32 0c0 11.4-16 27-16 27z" fill={C[type]} stroke="#fff" strokeWidth="2" />
                  <circle cx="18" cy="15" r="7.6" fill="#fff" />
                </svg>
                <span className="font-display text-sm font-bold uppercase italic tracking-widest">{type}</span>
              </div>
            ))}
            <div className="flex flex-col items-center gap-3">
              <span
                className="grid h-14 w-14 place-items-center rounded-full shadow-md"
                style={{ background: `conic-gradient(${C.beach} 0 120deg, ${C.grass} 120deg 170deg, ${C.indoor} 170deg 360deg)` }}
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-[#1C1917] font-display text-lg font-extrabold italic text-[#F3EEE6]">12</span>
              </span>
              <span className="font-display text-sm font-bold uppercase italic tracking-widest">Cluster</span>
            </div>
          </Reveal>
          <Reveal className="mt-3 text-sm text-muted-foreground">
            Pin colour is the venue type. A cluster&apos;s ring is split by the types inside it. A green pulse means a game is on right now.
          </Reveal>
        </section>

        {/* Voice */}
        <section>
          <SectionTitle kicker="06 · Voice" title="Talk like the captain" />
          <div className="grid gap-3 md:grid-cols-2">
            <Reveal className="rounded-2xl border border-live/25 bg-live/5 p-5">
              <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-live"><Check className="h-4 w-4" /> Like this</p>
              <ul className="space-y-2 text-sm">
                <li>&ldquo;3 games left today.&rdquo;</li>
                <li>&ldquo;Up next · in 40 min.&rdquo;</li>
                <li>&ldquo;Run games here? Add them.&rdquo;</li>
              </ul>
            </Reveal>
            <Reveal delay={0.06} className="rounded-2xl border border-destructive/25 bg-destructive/5 p-5">
              <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-destructive"><X className="h-4 w-4" /> Not this</p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>&ldquo;Discover amazing volleyball experiences!&rdquo;</li>
                <li>&ldquo;Leverage our platform to find sessions.&rdquo;</li>
                <li>&ldquo;Oops! Something went wrong 😢&rdquo;</li>
              </ul>
            </Reveal>
          </div>
          <Reveal className="mt-3 text-sm text-muted-foreground">Short, specific, a little gritty. Numbers over adjectives. Say when and where before why.</Reveal>
        </section>

        {/* Downloads */}
        <section id="downloads" className="scroll-mt-20">
          <SectionTitle kicker="07 · Downloads" title="Press kit" />
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {ASSETS.map(({ file, label, bg }, i) => (
              <Reveal key={file} delay={Math.min(i, 6) * 0.03}>
                <a
                  href={`/brand/${file}`}
                  download
                  className="group block overflow-hidden rounded-2xl border border-border bg-card transition-[transform,border-color] hover:-translate-y-0.5 hover:border-white/15"
                >
                  <div className={`relative grid aspect-[4/3] place-items-center overflow-hidden p-6 ${bg === 'light' ? 'bg-[#F3EEE6]' : 'bg-[oklch(0.15_0.008_65)]'}`}>
                    {bg === 'dark' && <div aria-hidden className="absolute inset-0 court-lines" />}
                    <img src={`/brand/${file}`} alt={label} className="relative h-[72%] w-[86%] object-contain transition-transform duration-300 group-hover:scale-105" />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <span className="text-xs font-semibold">{label}</span>
                    <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-muted-foreground group-hover:text-primary">
                      SVG <Download className="h-3 w-3" />
                    </span>
                  </div>
                </a>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-4 flex flex-wrap gap-2">
            {PNGS.map(([file, label]) => (
              <a key={file} href={`/brand/${file}`} download className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-muted">
                <Download className="h-3.5 w-3.5" /> {label}
              </a>
            ))}
          </Reveal>
        </section>
      </div>
    </>
  )
}
