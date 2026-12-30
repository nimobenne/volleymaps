import type { Venue } from '@/types'
import poster from '@/lib/map-poster.json'
import { posterPoint, type PosterFrame } from '@/lib/map-poster'
import { TYPE_COLORS } from './MapPin'

// Same condition as .map-poster-wide in globals.css.
const WIDE = '(min-width: 1200px) and (min-aspect-ratio: 4/3)'

function Dots({ venues, frame }: { venues: Venue[]; frame: PosterFrame }) {
  const { width, height } = poster[frame]
  return (
    // "slice" crops exactly like the image's object-cover, so the dots stay on their streets.
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className={`map-poster-${frame} absolute inset-0 h-full w-full`}
    >
      {venues.map(v => {
        const [cx, cy] = posterPoint(v.lng, v.lat, frame)
        return <circle key={v.id} cx={cx} cy={cy} r={6} fill={TYPE_COLORS[v.type]} stroke="#fff" strokeWidth={1.5} />
      })}
    </svg>
  )
}

interface MapPosterProps {
  venues: Venue[]
  loading: boolean
  onOpen: () => void
}

/** Still map shown until the visitor reaches for it: MapLibre is ~1 MB and blocked phones for seconds. */
export default function MapPoster({ venues, loading, onOpen }: MapPosterProps) {
  return (
    <>
      <button
        type="button"
        data-map-poster
        aria-busy={loading}
        className="group absolute inset-0 block h-full w-full cursor-pointer overflow-hidden focus-visible:outline-none"
        onClick={onOpen}
        // A mouse gives a head start: the live map is usually there before the first click.
        onPointerEnter={e => { if (e.pointerType === 'mouse') onOpen() }}
      >
        <picture>
          <source media={WIDE} srcSet="/map-poster-wide.webp" />
          <img src="/map-poster-portrait.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <Dots venues={venues} frame="portrait" />
        <Dots venues={venues} frame="wide" />
        <span
          style={{ background: 'oklch(0.17 0.008 65 / 95%)' }}
          className="glass absolute left-1/2 top-1/2 flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center whitespace-nowrap rounded-full px-5 font-display text-base font-bold uppercase italic tracking-wide text-foreground group-focus-visible:ring-2 group-focus-visible:ring-primary"
        >
          {loading ? 'Loading the map' : 'Open the map'}
        </span>
      </button>
      <p className="absolute bottom-[calc(150px+env(safe-area-inset-bottom,0px))] right-2 rounded bg-white/85 px-1.5 py-0.5 text-xs text-neutral-800 md:bottom-2">
        <a className="inline-tap-target" href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a>{' '}
        <a className="inline-tap-target" href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">© OpenMapTiles</a>{' '}
        <a className="inline-tap-target" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      </p>
    </>
  )
}
