'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'motion/react'
import { Plus } from 'lucide-react'
import LogoMark from './brand/LogoMark'
import Wordmark from './brand/Wordmark'

const NAV = [
  { href: '/', label: 'Map' },
  { href: '/venues', label: 'Venues' },
  { href: '/contact', label: 'Contact' },
]

export default function SiteHeader() {
  const pathname = usePathname()
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <header className="relative z-30 flex h-13 shrink-0 items-center justify-between border-b border-white/[0.06] bg-card/95 px-4 backdrop-blur md:px-6">
      {/* Amber hairline: the brand's one bit of chrome */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      <Link href="/" aria-label="VolleyMaps home">
        <motion.span initial="rest" animate="rest" whileHover="hover" className="flex items-center gap-2">
          <LogoMark animate="hover" className="h-8 w-8" />
          <Wordmark className="text-[1.45rem]" />
        </motion.span>
      </Link>

      <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
        {NAV.map(({ href, label }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-full bg-white/[0.07]"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <span className="relative">{label}</span>
            </Link>
          )
        })}
      </nav>

      <motion.div className="hidden md:block" whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }}>
        <Link
          href="/add-your-game"
          className="relative flex min-h-10 items-center gap-1.5 overflow-hidden rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground shadow-[0_0_24px_-6px_oklch(0.82_0.17_75/0.7)]"
        >
          <span aria-hidden className="sheen absolute inset-0 opacity-60" />
          <Plus className="relative h-4 w-4" strokeWidth={2.75} />
          <span className="relative">Add your game</span>
        </Link>
      </motion.div>
    </header>
  )
}
