'use client'

import { MotionConfig } from 'motion/react'

// One place to honour prefers-reduced-motion for every motion component:
// transforms are skipped, opacity fades stay.
export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
