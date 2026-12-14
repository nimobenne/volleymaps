'use client'

import { useId } from 'react'
import { motion, useReducedMotion, type Variants } from 'motion/react'
import brand from '@/lib/brand.json'

// The VolleyMaps mark: a map pin whose head is a volleyball. Geometry comes from
// lib/brand.json, the same file scripts/make-brand.mjs exports the brand kit from,
// so the header logo and every downloaded asset are the same drawing.

const C = brand.colors

interface LogoMarkProps {
  className?: string
  /** 'color' (default) or 'mono' (single ink = currentColor, ball knocked out). */
  variant?: 'color' | 'mono'
  /**
   * 'hover': the ball spins and the pin hops when a parent with `group`
   *          (or the mark itself) is hovered.
   * 'loop':  continuous bounce + spin, for loading states.
   * false:   static.
   */
  animate?: 'hover' | 'loop' | false
  title?: string
}

const pinVariants: Variants = {
  rest: { y: 0, scaleY: 1 },
  hover: { y: [0, -5, 0, -1.5, 0], scaleY: [1, 1.04, 0.94, 1.01, 1], transition: { duration: 0.7, ease: 'easeOut' } },
  loop: {
    y: [0, -8, 0],
    scaleY: [1, 1.05, 0.92],
    transition: { duration: 0.9, repeat: Infinity, ease: ['easeOut', 'easeIn'], times: [0, 0.45, 1] },
  },
}

const ballVariants: Variants = {
  rest: { rotate: 0 },
  hover: { rotate: 240, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
  loop: { rotate: 360, transition: { duration: 1.8, repeat: Infinity, ease: 'linear' } },
}

export default function LogoMark({ className = 'h-7 w-7', variant = 'color', animate = false, title }: LogoMarkProps) {
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const live = reduce ? false : animate
  const state = live === 'loop' ? 'loop' : 'rest'

  const seams = (
    <g clipPath={`url(#${id}-c)`}>
      <g transform={brand.seamTransform}>
        <motion.g
          variants={live ? ballVariants : undefined}
          fill="none"
          stroke={variant === 'mono' ? '#fff' : C.amber}
          strokeWidth={brand.seamStroke}
          strokeLinecap="round"
        >
          {brand.seamRotations.map(r => (
            <g key={r} transform={`rotate(${r})`}>
              {brand.seamArcs.map(a => <circle key={a.r} cx={0} cy={a.cy} r={a.r} />)}
            </g>
          ))}
        </motion.g>
      </g>
    </g>
  )

  return (
    <motion.svg
      viewBox={brand.viewBox}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      // In hover mode the mark also inherits 'rest'/'hover' from a parent
      // motion element, so a whole link can trigger it, not just the icon.
      initial={live === 'hover' ? undefined : 'rest'}
      animate={live === 'hover' ? undefined : state}
      whileHover={live === 'hover' ? 'hover' : undefined}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <clipPath id={`${id}-c`}>
          <circle cx={brand.ball.cx} cy={brand.ball.cy} r={brand.ball.r} />
        </clipPath>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={C.amberLight} />
          <stop offset="0.55" stopColor={C.amber} />
          <stop offset="1" stopColor={C.amberDeep} />
        </linearGradient>
        {variant === 'mono' && (
          <mask id={`${id}-m`}>
            <rect width="64" height="64" fill="#fff" />
            <circle cx={brand.ball.cx} cy={brand.ball.cy} r={brand.ball.r} fill="#000" />
            {seams}
          </mask>
        )}
      </defs>
      <motion.g variants={live ? pinVariants : undefined} style={{ originX: '50%', originY: '96%' }}>
        {variant === 'mono' ? (
          <path d={brand.pin} fill="currentColor" mask={`url(#${id}-m)`} />
        ) : (
          <>
            <path d={brand.pin} fill={`url(#${id}-g)`} />
            <circle cx={brand.ball.cx} cy={brand.ball.cy} r={brand.ball.r} fill={C.charcoal} />
            {seams}
          </>
        )}
      </motion.g>
    </motion.svg>
  )
}
