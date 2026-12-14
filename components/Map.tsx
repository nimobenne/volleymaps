'use client'

import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { AnimatePresence, motion } from 'motion/react'
import type { Venue, GameSession } from '@/types'
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_STYLE } from '@/lib/mapbox'
import { isLiveNow, isToday, hasEnded } from '@/lib/sessions'
import { matchesFilters, DEFAULT_FILTERS, type SessionFilters } from '@/lib/filters'
import { getVenueLabel } from '@/lib/utils'
import { fanOffsets } from '@/lib/fan'
import { createPinElement, createClusterElement, type ClusterCounts } from './MapPin'
import LogoMark from './brand/LogoMark'

// maplibre-gl 6 needs its worker served as a file; scripts/copy-map-worker.mjs puts it in public/.
maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs')

const SOURCE = 'venues'

interface MapProps {
  venues: Venue[]
  sessions: GameSession[]
  filters: SessionFilters
  selectedId: string | null
  onSelect: (venueId: string | null) => void
  onGeolocate?: (coords: { lat: number; lng: number }) => void
  /** Bumped once a minute by the parent so live/ended state refreshes. */
  tick?: number
}

type VenueFeature = GeoJSON.Feature<GeoJSON.Point, { id: string; type: Venue['type'] }>

function filtersActive(f: SessionFilters) {
  return (Object.keys(DEFAULT_FILTERS) as (keyof SessionFilters)[]).some(k =>
    k === 'query' ? f.query.trim() !== '' : f[k] !== DEFAULT_FILTERS[k],
  )
}

const isDesktop = () => window.matchMedia('(min-width: 768px)').matches

export default function Map({ venues, sessions, filters, selectedId, onSelect, onGeolocate, tick = 0 }: MapProps) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const onSelectRef = useRef(onSelect)
  const onGeolocateRef = useRef(onGeolocate)
  // One pin element per venue, kept for the life of the map (no re-mount flashes).
  const pins = useRef(new globalThis.Map<string, maplibregl.Marker>())
  const clusters = useRef(new globalThis.Map<string, maplibregl.Marker>())
  const onScreen = useRef(new globalThis.Map<string, maplibregl.Marker>())
  const venuesRef = useRef(venues)
  const selectedRef = useRef(selectedId)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    onSelectRef.current = onSelect
    onGeolocateRef.current = onGeolocate
    venuesRef.current = venues
    selectedRef.current = selectedId
  })

  // ── Create the map once ──────────────────────────────────────────────────
  useEffect(() => {
    if (!container.current || mapRef.current) return
    const desktop = isDesktop()
    const pinStore = pins.current
    const screenStore = onScreen.current
    const clusterStore = clusters.current

    const map = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: { compact: true },
      fadeDuration: 150,
    })
    mapRef.current = map

    const geo = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: false,
      showAccuracyCircle: false,
    })
    geo.on('geolocate', (e: { coords: GeolocationCoordinates }) => {
      onGeolocateRef.current?.({ lat: e.coords.latitude, lng: e.coords.longitude })
    })
    // Phones pinch to zoom, so the zoom buttons only exist on desktop. On
    // phones "locate me" moves bottom-right, clear of the filter bar.
    if (desktop) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(geo, desktop ? 'top-right' : 'bottom-right')
    map.on('click', () => onSelectRef.current(null))

    const syncMarkers = () => {
      if (!map.getSource(SOURCE) || !map.isSourceLoaded(SOURCE)) return
      const next = new globalThis.Map<string, maplibregl.Marker>()
      for (const f of map.querySourceFeatures(SOURCE)) {
        const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number]
        const p = f.properties as Record<string, unknown>
        if (p.cluster) {
          const key = `c${p.cluster_id}`
          if (next.has(key)) continue
          let marker = clusterStore.get(key)
          if (!marker) {
            const mix: ClusterCounts = { beach: Number(p.beach), grass: Number(p.grass), indoor: Number(p.indoor) }
            const el = createClusterElement(Number(p.point_count), mix, async () => {
              const src = map.getSource(SOURCE) as maplibregl.GeoJSONSource
              const zoom = await src.getClusterExpansionZoom(Number(p.cluster_id))
              map.easeTo({ center: coords, zoom: zoom + 0.4, duration: 600 })
            })
            marker = new maplibregl.Marker({ element: el }).setLngLat(coords)
            clusterStore.set(key, marker)
          }
          next.set(key, marker)
        } else {
          const marker = pinStore.get(String(p.id))
          if (marker) next.set(String(p.id), marker)
        }
      }
      for (const [key, marker] of next) if (!screenStore.has(key)) marker.addTo(map)
      for (const [key, marker] of screenStore) if (!next.has(key)) marker.remove()
      screenStore.clear()
      for (const [k, m] of next) screenStore.set(k, m)
    }

    map.on('load', () => {
      map.addSource(SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterRadius: 52,
        clusterMaxZoom: 13,
        clusterProperties: {
          beach: ['+', ['case', ['==', ['get', 'type'], 'beach'], 1, 0]],
          grass: ['+', ['case', ['==', ['get', 'type'], 'grass'], 1, 0]],
          indoor: ['+', ['case', ['==', ['get', 'type'], 'indoor'], 1, 0]],
        },
      })
      // Invisible layer: a source only gets tiled (and queryable) when a layer uses it.
      map.addLayer({ id: 'venues-anchor', type: 'circle', source: SOURCE, paint: { 'circle-radius': 0, 'circle-opacity': 0 } })

      // Frame the venues rather than a fixed centre (the old view was ~40% lake),
      // unless a shared link already picked one.
      const vs = venuesRef.current
      if (vs.length > 1 && !selectedRef.current) {
        const bounds = new maplibregl.LngLatBounds()
        vs.forEach(v => bounds.extend([v.lng, v.lat]))
        map.fitBounds(bounds, {
          padding: desktop ? { top: 130, bottom: 50, left: 60, right: 60 } : { top: 150, bottom: 170, left: 50, right: 50 },
          maxZoom: 12.5,
          duration: 0,
        })
      }
      setLoaded(true)
    })
    map.on('render', syncMarkers)

    return () => {
      map.remove()
      mapRef.current = null
      pinStore.clear()
      clusterStore.clear()
      screenStore.clear()
    }
  }, [])

  // ── Push filtered venues into the clustered source ───────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!map || !loaded) return
    const desktop = isDesktop()
    const active = filtersActive(filters)
    const features: VenueFeature[] = []

    for (const venue of venues) {
      const own = sessions.filter(s => s.venue_id === venue.id)
      if (active && !own.some(s => matchesFilters(s, venue, filters))) continue

      const today = own.filter(s => isToday(s) && !hasEnded(s)).length
      const live = own.some(isLiveNow)
      const label = `${venue.name}, ${getVenueLabel(venue.type)}${live ? ', game on now' : ''}${today ? `, ${today} game${today === 1 ? '' : 's'} left today` : ''}`

      let marker = pins.current.get(venue.id)
      if (!marker) {
        const el = createPinElement({
          type: venue.type,
          label,
          isMobile: !desktop,
          onActivate: () => onSelectRef.current(venue.id),
        })
        marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        pins.current.set(venue.id, marker)
      }
      marker.setLngLat([venue.lng, venue.lat])
      const el = marker.getElement()
      el.setAttribute('aria-label', label)
      el.classList.toggle('is-live', live)

      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [venue.lng, venue.lat] },
        properties: { id: venue.id, type: venue.type },
      })
    }

    // Venues sharing one coordinate would stack into a single clickable pin.
    const offsets = fanOffsets(features.map(f => ({
      id: f.properties.id, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1],
    })))
    for (const [id, offset] of offsets) pins.current.get(id)?.setOffset(offset)

    // Cluster ids are only stable for one dataset.
    for (const [key, marker] of clusters.current) {
      marker.remove()
      onScreen.current.delete(key)
    }
    clusters.current.clear()
    ;(map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features })
  }, [venues, sessions, filters, loaded, tick])

  // ── Selection: highlight the pin and bring it into view ──────────────────
  useEffect(() => {
    for (const [id, marker] of pins.current) marker.getElement().classList.toggle('is-selected', id === selectedId)
    const map = mapRef.current
    if (!map || !loaded || !selectedId) return
    const venue = venues.find(v => v.id === selectedId)
    if (!venue) return
    const desktop = isDesktop()
    map.easeTo({
      center: [venue.lng, venue.lat],
      zoom: Math.max(map.getZoom(), 13.6),
      // Keep the pin clear of the venue card (bottom sheet on phones, left card on desktop).
      offset: desktop ? [120, 0] : [0, -Math.round(window.innerHeight * 0.2)],
      duration: 700,
    })
  }, [selectedId, loaded, venues])

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      <AnimatePresence>
        {!loaded && (
          <motion.div
            key="loading"
            className="absolute inset-0 z-[6] grid place-items-center bg-background grain floodlight"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            role="status"
            aria-label="Loading map"
          >
            <div className="flex flex-col items-center gap-4">
              <LogoMark animate="loop" className="h-16 w-16" />
              <div className="h-1.5 w-10 rounded-full bg-black/40 blur-[2px]" aria-hidden />
              <p className="font-display text-sm font-bold uppercase italic tracking-[0.2em] text-muted-foreground">
                Loading the courts
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
