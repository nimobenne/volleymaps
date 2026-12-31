'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { AnimatePresence, motion, animate, useDragControls, useMotionValue, type PanInfo } from 'motion/react'
import { ChevronUp, SearchX } from 'lucide-react'
import type { Venue, GameSession, TypeFilter, SkillFilter, DayFilter, CostFilter } from '@/types'
import { getAllSessionsSorted, getTodaysSessions, hasEnded } from '@/lib/sessions'
import { matchesFilters, type SessionFilters } from '@/lib/filters'
import { useMounted, useNowTick } from '@/lib/hooks'
import Filters from './Filters'
import { TYPE_COLORS } from './MapPin'
import LiveFeed from './LiveFeed'
import SearchBar from './SearchBar'
import VenuePopover from './VenuePopover'
import MapPoster from './MapPoster'

const Map = dynamic(() => import('./Map'), { ssr: false })

interface HomeClientProps {
  venues: Venue[]
  sessions: GameSession[]
  /** Not-yet-started seasons, for the venue card only. */
  planned: GameSession[]
}

// ── ?venue=<slug> as an external store: shareable, and SSR renders "none" ──
function subscribeToUrl(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}
const readVenueParam = () => new URLSearchParams(window.location.search).get('venue')

function subscribeToResize(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

const SHEET_PEEK = 88
const NAV_H = 56
const SPRING = { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 } as const

export default function HomeClient({ venues, sessions, planned }: HomeClientProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('all')
  const [dayFilter, setDayFilter] = useState<DayFilter>('all')
  const [costFilter, setCostFilter] = useState<CostFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState<boolean | null>(null)
  // The live map loads on demand; until it is drawn a still map stands in.
  const [mapOpen, setMapOpen] = useState(false)
  const [mapLoaded, setMapLoaded] = useState(false)
  // undefined = follow the URL; string/null = the visitor has since picked.
  const [picked, setPicked] = useState<string | null | undefined>(undefined)

  const mounted = useMounted()
  const tick = useNowTick(60_000)
  const urlSlug = useSyncExternalStore(subscribeToUrl, readVenueParam, () => null)
  const viewportH = useSyncExternalStore(subscribeToResize, () => window.innerHeight, () => 800)

  const venueById = useMemo(() => Object.fromEntries(venues.map(v => [v.id, v])), [venues])
  const filters: SessionFilters = useMemo(
    () => ({ type: typeFilter, skill: skillFilter, day: dayFilter, cost: costFilter, query: searchQuery }),
    [typeFilter, skillFilter, dayFilter, costFilter, searchQuery],
  )
  const sessionMatches = useCallback(
    (s: GameSession) => matchesFilters(s, venueById[s.venue_id], filters),
    [venueById, filters],
  )
  const matching = useMemo(() => sessions.filter(sessionMatches), [sessions, sessionMatches])

  const selectedId = picked !== undefined ? picked : (venues.find(v => v.slug === urlSlug)?.id ?? null)
  const selectedVenue = selectedId ? venueById[selectedId] ?? null : null
  // A card for a venue the filters just hid would describe something no longer on the map.
  const anyFilter = typeFilter !== 'all' || skillFilter !== 'all' || dayFilter !== 'all' || costFilter !== 'all' || searchQuery.trim() !== ''
  const visibleSelected =
    selectedVenue && (!anyFilter || matching.some(s => s.venue_id === selectedVenue.id)) ? selectedVenue : null

  // Picking a venue (list, search, ?venue= link) needs the live map, and it stays from then on.
  if (visibleSelected && !mapOpen) setMapOpen(true)

  const select = useCallback((id: string | null) => {
    setPicked(id)
    if (id) setSheetOpen(false)
    const url = new URL(window.location.href)
    const slug = id ? venueById[id]?.slug : null
    if (slug) url.searchParams.set('venue', slug)
    else url.searchParams.delete('venue')
    window.history.replaceState(null, '', url)
  }, [venueById])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (visibleSelected) select(null)
      else if (sheetOpen) setSheetOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visibleSelected, sheetOpen, select])

  function clearFilters() {
    setTypeFilter('all'); setSkillFilter('all'); setDayFilter('all'); setCostFilter('all'); setSearchQuery('')
  }

  // Time-dependent numbers only exist on the client. The homepage HTML is
  // cached (ISR), so a server-rendered "8 games today" can be hours stale by
  // the time it hydrates, and that mismatch threw React error #418 in prod.
  void tick
  const todayLeft = mounted ? getTodaysSessions(matching).filter(s => !hasEnded(s)).length : 0
  const totalCount = matching.length
  // Narrower than totalCount: the list puts games a week or more away under "Later".
  const week = mounted ? getAllSessionsSorted(matching) : null
  const weekCount = week ? week.today.length + week.upcoming.length : 0

  // ── Phone sheet: drag the handle; springs between peek / open / hidden ──
  const sheetH = Math.round(viewportH * 0.72)
  const target = visibleSelected ? sheetH + 12 : sheetOpen ? 0 : sheetH - SHEET_PEEK
  const y = useMotionValue(sheetH + 12)
  const dragControls = useDragControls()
  useEffect(() => {
    const controls = animate(y, target, SPRING)
    return () => controls.stop()
  }, [target, y])

  function onSheetDragEnd(_: unknown, info: PanInfo) {
    const flingDown = info.velocity.y > 450 || info.offset.y > 90
    const flingUp = info.velocity.y < -450 || info.offset.y < -60
    if (sheetOpen && flingDown) setSheetOpen(false)
    else if (!sheetOpen && flingUp) setSheetOpen(true)
    else animate(y, target, SPRING)
  }

  return (
    <div className="relative flex h-full overflow-hidden">
      <div className="relative flex-1">
        {/* Court Lights: warm floodlight falloff from the top of the map */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-56"
          style={{ background: 'radial-gradient(ellipse 120% 100% at 50% -40%, oklch(0.13 0.008 65 / 70%), oklch(0.82 0.17 75 / 6%) 45%, transparent 75%)' }}
        />
        <motion.div
          // Phones have no room for this bar, the picked pin and its card together.
          className={`pointer-events-auto absolute left-1/2 top-3 z-10 flex w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center gap-2 sm:w-auto ${visibleSelected ? 'max-md:hidden' : ''}`}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        >
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
          <Filters
            typeFilter={typeFilter}
            onTypeChange={setTypeFilter}
            skillFilter={skillFilter}
            onSkillChange={setSkillFilter}
            dayFilter={dayFilter}
            onDayChange={setDayFilter}
            costFilter={costFilter}
            onCostChange={setCostFilter}
          />
        </motion.div>

        {mapOpen && (
          <Map
            venues={venues}
            sessions={sessions}
            filters={filters}
            selectedId={visibleSelected?.id ?? null}
            onSelect={select}
            onGeolocate={setUserCoords}
            onLoaded={() => setMapLoaded(true)}
            tick={tick}
          />
        )}
        <AnimatePresence>
          {!mapLoaded && (
            <motion.div key="poster" className="absolute inset-0 z-[4]" exit={{ opacity: 0, transition: { duration: 0.4 } }}>
              <MapPoster
                venues={anyFilter ? venues.filter(v => matching.some(s => s.venue_id === v.id)) : venues}
                loading={mapOpen}
                onOpen={() => setMapOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="absolute bottom-[calc(195px+env(safe-area-inset-bottom,0px))] left-3 z-[5] md:bottom-4">
          <button
            type="button"
            aria-expanded={legendOpen ?? true}
            aria-controls="map-legend"
            onClick={() => setLegendOpen(open => open === null ? true : !open)}
            style={{ background: 'oklch(0.17 0.008 65 / 95%)' }}
            className="glass min-h-[44px] rounded-lg px-3 text-xs font-semibold text-foreground md:min-h-0 md:py-1.5"
          >
            Map key
          </button>
          <div
            id="map-legend"
            role="group"
            aria-label="Map legend"
            className={`glass mt-1 rounded-xl px-3 py-2 text-xs font-medium text-foreground ${legendOpen === null ? 'hidden md:block' : legendOpen ? 'block' : 'hidden'}`}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex items-center gap-1"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_COLORS.beach }} />Beach</span>
              <span className="flex items-center gap-1"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_COLORS.grass }} />Grass</span>
              <span className="flex items-center gap-1"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: TYPE_COLORS.indoor }} />Indoor</span>
            </div>
            <p className="mt-1 text-foreground">Cluster rings show the venue mix.</p>
          </div>
        </div>

        {/* Nothing matches: say so on the map, not only inside a collapsed sheet. */}
        <AnimatePresence>
          {totalCount === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className="glass absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl px-6 py-5 text-center"
              role="status"
            >
              <SearchX className="mb-2 h-7 w-7 text-primary" aria-hidden />
              <p className="font-display text-lg font-bold uppercase italic tracking-wide">No games match</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Try fewer filters or another search.</p>
              <button
                onClick={clearFilters}
                className="mt-3 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition hover:brightness-110 active:scale-95"
              >
                Clear all filters
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {visibleSelected && (
            <VenuePopover
              key={visibleSelected.id}
              venue={visibleSelected}
              sessions={[...sessions, ...planned].filter(s => s.venue_id === visibleSelected.id)}
              onClose={() => select(null)}
            />
          )}
        </AnimatePresence>
      </div>

      <aside className="hidden w-80 shrink-0 flex-col overflow-hidden border-l border-border bg-card md:flex lg:w-96">
        <LiveFeed
          venues={venues}
          sessions={sessions}
          filters={filters}
          userCoords={userCoords}
          onClearFilters={clearFilters}
          onSelectVenue={select}
          tick={tick}
        />
      </aside>

      {/* Phone sheet. Client-only: its position depends on the viewport height. */}
      {mounted && (
        <motion.div
          className="fixed inset-x-0 z-30 overflow-hidden rounded-t-3xl border-t border-white/10 bg-card shadow-[0_-20px_50px_-20px_rgb(0_0_0/0.8)] md:hidden"
          style={{ y, height: sheetH, bottom: `calc(${NAV_H}px + env(safe-area-inset-bottom, 0px))` }}
          drag="y"
          dragListener={false}
          dragControls={dragControls}
          dragConstraints={{ top: 0, bottom: sheetH - SHEET_PEEK }}
          dragElastic={0.06}
          dragMomentum={false}
          onDragEnd={onSheetDragEnd}
        >
          <button
            className="flex w-full touch-none select-none flex-col items-center pb-2 pt-2.5 transition-colors active:bg-muted/40"
            onPointerDown={e => dragControls.start(e)}
            onClick={() => setSheetOpen(o => !o)}
            aria-label={sheetOpen ? 'Collapse games list' : 'Expand games list'}
            aria-expanded={sheetOpen}
          >
            <div className="mb-2.5 h-1 w-10 rounded-full bg-white/20" />
            <div className="flex w-full items-center justify-between px-4">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-base font-extrabold uppercase italic tracking-wide">
                  {todayLeft > 0 ? `${todayLeft} game${todayLeft !== 1 ? 's' : ''} left today` : 'Games this week'}
                </span>
                {todayLeft > 0 && (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                  </span>
                )}
                {weekCount > 0 && <span className="text-xs text-muted-foreground">{weekCount} this week</span>}
              </div>
              <motion.span animate={{ rotate: sheetOpen ? 180 : 0 }} transition={SPRING}>
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              </motion.span>
            </div>
          </button>

          <div className="overflow-y-auto overscroll-contain" style={{ height: sheetH - SHEET_PEEK }}>
            <LiveFeed
              venues={venues}
              sessions={sessions}
              filters={filters}
              userCoords={userCoords}
              onClearFilters={clearFilters}
              onSelectVenue={select}
              tick={tick}
            />
          </div>
        </motion.div>
      )}
    </div>
  )
}
