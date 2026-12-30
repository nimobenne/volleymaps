export const DEFAULT_CENTER: [number, number] = [-79.3832, 43.6532] // Toronto
export const DEFAULT_ZOOM = 11

// Clusters exist up to and including this zoom.
export const CLUSTER_MAX_ZOOM = 13
// A picked venue zooms at least this far: any less and it can stay hidden inside a cluster.
export const SELECT_ZOOM = CLUSTER_MAX_ZOOM + 1

// OpenFreeMap Bright: free, no key, commercial use allowed. The still map uses the same style.
// Parks = green, water = blue, roads = warm tones
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/bright'
