import brand from '@/lib/brand.json'
import type { VenueType } from '@/types'

// Map markers are plain DOM elements (MapLibre owns their position), so these
// build HTMLElements, not React. Hover, focus, selected and entry animations
// live in app/globals.css under `.vm-marker` / `.vm-cluster`.

export const TYPE_COLORS: Record<VenueType, string> = {
  beach: brand.colors.beach,
  indoor: brand.colors.indoor,
  grass: brand.colors.grass,
}

const SVG_NS = 'http://www.w3.org/2000/svg'

// Volleyball seams for the pin head: one arc per panel group, clipped to the ball.
// Same construction as the logo (lib/brand.json), thinned out for 36px.
function seamsMarkup(color: string, clipId: string) {
  const arc = brand.seamArcs[0]
  const groups = brand.seamRotations
    .map(r => `<circle transform="rotate(${r})" cx="0" cy="${arc.cy}" r="${arc.r}"/>`)
    .join('')
  return `<g clip-path="url(#${clipId})"><g transform="translate(18 15) rotate(-14) scale(0.72)" fill="none" stroke="${color}" stroke-width="2.4">${groups}</g></g>`
}

let uid = 0

export interface PinOptions {
  type: VenueType
  label: string
  isMobile: boolean
  onActivate: () => void
}

export function createPinElement({ type, label, isMobile, onActivate }: PinOptions): HTMLElement {
  const color = TYPE_COLORS[type] ?? TYPE_COLORS.indoor
  const w = isMobile ? 40 : 34
  const h = Math.round(w * (44 / 36))
  const clipId = `vm-pin-clip-${++uid}`

  const el = document.createElement('div')
  el.className = 'vm-marker'
  el.setAttribute('role', 'button')
  el.setAttribute('tabindex', '0')
  el.setAttribute('aria-label', label)
  el.style.cssText = `width:${w}px;height:${h}px;`

  const ring = Math.round(w * 1.5)
  const pulse = document.createElement('div')
  pulse.className = 'vm-pulse'
  pulse.style.cssText = `width:${ring}px;height:${ring}px;border:2px solid ${brand.colors.live};left:${(w - ring) / 2}px;top:${Math.round(h * 0.34) - ring / 2}px;`
  el.appendChild(pulse)

  const body = document.createElementNS(SVG_NS, 'svg')
  body.setAttribute('class', 'vm-body')
  body.setAttribute('width', String(w))
  body.setAttribute('height', String(h))
  body.setAttribute('viewBox', '0 0 36 44')
  body.innerHTML = `
    <defs><clipPath id="${clipId}"><circle cx="18" cy="15" r="7.6"/></clipPath></defs>
    <path d="M18 43S2 27.4 2 16a16 16 0 0 1 32 0c0 11.4-16 27-16 27z" fill="${color}" stroke="#fff" stroke-opacity="0.92" stroke-width="2"/>
    <circle cx="18" cy="15" r="7.6" fill="#fff"/>
    ${seamsMarkup(color, clipId)}`
  el.appendChild(body)

  el.addEventListener('click', e => {
    e.stopPropagation()
    onActivate()
  })
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onActivate()
    }
  })
  return el
}

export interface ClusterCounts {
  beach: number
  grass: number
  indoor: number
}

// A cluster is a charcoal disc with the venue count, ringed by a conic gradient
// split by venue type, so you can tell a beach cluster from an indoor one.
// MapLibre positions the outer element with `transform`, so the entry and hover
// animations go on the inner `.vm-cluster` disc, never on the element itself.
export function createClusterElement(count: number, mix: ClusterCounts, onActivate: () => void): HTMLElement {
  const size = count >= 20 ? 58 : count >= 8 ? 50 : 44
  const total = Math.max(1, mix.beach + mix.grass + mix.indoor)
  const a = (mix.beach / total) * 360
  const b = a + (mix.grass / total) * 360

  const el = document.createElement('div')
  el.className = 'vm-cluster-marker'
  el.setAttribute('role', 'button')
  el.setAttribute('tabindex', '0')
  el.setAttribute('aria-label', `${count} venues here. Zoom in`)
  el.style.cssText = `width:${size}px;height:${size}px;`
  el.innerHTML = `<div class="vm-cluster" style="width:100%;height:100%;background:conic-gradient(${TYPE_COLORS.beach} 0deg ${a}deg, ${TYPE_COLORS.grass} ${a}deg ${b}deg, ${TYPE_COLORS.indoor} ${b}deg 360deg)"><span style="width:${size - 10}px;height:${size - 10}px;font-size:${size >= 50 ? 20 : 17}px">${count}</span></div>`
  el.addEventListener('click', e => {
    e.stopPropagation()
    onActivate()
  })
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onActivate()
    }
  })
  return el
}
