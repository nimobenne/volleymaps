'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, X } from 'lucide-react'

interface SearchBarProps {
  value: string
  onChange: (v: string) => void
}

export default function SearchBar({ value, onChange }: SearchBarProps) {
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)

  // "/" jumps to search, like most map and docs sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key !== '/' || t?.closest('input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const wide = focused || value.length > 0

  return (
    <motion.div
      className="glass relative flex h-11 items-center rounded-full"
      initial={false}
      animate={{ width: wide ? 320 : 264 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      style={{ maxWidth: 'calc(100vw - 2rem)' }}
    >
      <Search className={`pointer-events-none absolute left-3.5 h-4 w-4 transition-colors ${focused ? 'text-primary' : 'text-muted-foreground'}`} aria-hidden />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={e => { if (e.key === 'Escape' && value) { e.stopPropagation(); onChange('') } }}
        placeholder="Search venues or areas"
        aria-label="Search venues"
        className="h-full w-full rounded-full bg-transparent pl-10 pr-11 text-base sm:text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <AnimatePresence initial={false}>
        {value ? (
          <motion.button
            key="clear"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => { onChange(''); input.current?.focus() }}
            aria-label="Clear search"
            className="absolute right-1.5 grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </motion.button>
        ) : (
          !focused && (
            <motion.kbd
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-hidden
              className="absolute right-3 hidden whitespace-nowrap rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-sans text-xs font-semibold text-muted-foreground md:block"
            >
              /
            </motion.kbd>
          )
        )}
      </AnimatePresence>
    </motion.div>
  )
}
