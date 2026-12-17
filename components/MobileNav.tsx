'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'motion/react'
import { Map, CirclePlus, Mail, List, LucideIcon } from 'lucide-react'

const ITEMS: { href: string; label: string; Icon: LucideIcon }[] = [
  { href: '/', label: 'Map', Icon: Map },
  { href: '/venues', label: 'Venues', Icon: List },
  { href: '/add-your-game', label: 'Add your game', Icon: CirclePlus },
  { href: '/contact', label: 'Contact', Icon: Mail },
]

export default function MobileNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-white/[0.06] bg-card/95 px-2 pt-1.5 backdrop-blur-xl md:hidden"
      style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))' }}
    >
      {ITEMS.map(({ href, label, Icon }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-w-16 flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold transition-colors ${
              active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {active && (
              <motion.span
                layoutId="mobile-nav-active"
                aria-hidden
                className="absolute -top-1.5 h-0.5 w-8 rounded-full bg-primary shadow-[0_0_10px_oklch(0.82_0.17_75)]"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <motion.span whileTap={{ scale: 0.85 }} className="flex">
              <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
            </motion.span>
            <span className={active ? 'font-display uppercase italic tracking-wide' : ''}>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
