'use client'

import { useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/** false during SSR and the hydrating render, true after. No setState-in-effect. */
export function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false)
}

/**
 * A number that changes every `ms` milliseconds (bucketed wall-clock time), so
 * live/soon/ended labels refresh without a reload. 0 on the server.
 */
export function useNowTick(ms: number) {
  return useSyncExternalStore(
    onChange => {
      const id = window.setInterval(onChange, ms)
      return () => window.clearInterval(id)
    },
    () => Math.floor(Date.now() / ms),
    () => 0,
  )
}
