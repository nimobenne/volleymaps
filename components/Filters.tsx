'use client'

import { useId, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Waves, Trees, Building2, SlidersHorizontal, LayoutGrid, LucideIcon } from 'lucide-react'
import type { TypeFilter, SkillFilter, DayFilter, CostFilter } from '@/types'

interface FiltersProps {
  typeFilter: TypeFilter
  onTypeChange: (type: TypeFilter) => void
  skillFilter: SkillFilter
  onSkillChange: (skill: SkillFilter) => void
  dayFilter: DayFilter
  onDayChange: (v: DayFilter) => void
  costFilter: CostFilter
  onCostChange: (v: CostFilter) => void
}

const TYPE_OPTIONS: { value: TypeFilter; label: string; Icon: LucideIcon; tint?: string }[] = [
  { value: 'all',    label: 'All',    Icon: LayoutGrid },
  { value: 'beach',  label: 'Beach',  Icon: Waves,     tint: 'var(--beach)' },
  { value: 'grass',  label: 'Grass',  Icon: Trees,     tint: 'var(--grass)' },
  { value: 'indoor', label: 'Indoor', Icon: Building2, tint: 'var(--indoor-soft)' },
]

const DAY_OPTIONS: { value: DayFilter; label: string }[] = [
  { value: 'all',     label: 'All days' },
  { value: 'today',   label: 'Today' },
  { value: 'weekend', label: 'Weekend' },
]

const SKILL_OPTIONS: { value: SkillFilter; label: string }[] = [
  { value: 'all',          label: 'Any skill' },
  { value: 'beginner',     label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'competitive',  label: 'Competitive' },
]

const COST_OPTIONS: { value: CostFilter; label: string }[] = [
  { value: 'all',  label: 'Any cost' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
]

const PILL_SPRING = { type: 'spring', stiffness: 500, damping: 38 } as const

interface PillRowProps<T extends string> {
  label: string
  options: { value: T; label: string; Icon?: LucideIcon; tint?: string }[]
  active: T
  onSelect: (v: T) => void
  pillSize?: 'md' | 'sm'
}

// The active state is one shared "puck" that slides between options (layoutId),
// so changing a filter reads as motion rather than a colour flip.
function PillRow<T extends string>({ label, options, active, onSelect, pillSize = 'md' }: PillRowProps<T>) {
  const group = useId()
  return (
    <LayoutGroup id={group}>
      <div role="group" aria-label={label} className="glass flex items-center gap-0.5 rounded-full p-1">
        {options.map(({ value, label: text, Icon, tint }) => {
          const on = active === value
          return (
            <button
              key={value}
              onClick={() => onSelect(value)}
              aria-pressed={on}
              className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors duration-150 ${
                pillSize === 'md' ? 'min-h-[36px] min-w-[36px] px-2.5 py-1.5 text-xs md:px-4 md:text-sm' : 'min-h-[30px] px-3 py-1 text-[11px]'
              } ${on ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {on && (
                <motion.span
                  layoutId="puck"
                  className="absolute inset-0 rounded-full bg-primary shadow-[0_0_18px_-2px_oklch(0.82_0.17_75/0.55)]"
                  transition={PILL_SPRING}
                />
              )}
              {Icon && (
                <Icon
                  className="relative h-3.5 w-3.5 shrink-0"
                  style={!on && tint ? { color: tint } : undefined}
                  aria-hidden
                />
              )}
              <span className="relative">{text}</span>
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}

export default function Filters({
  typeFilter, onTypeChange, skillFilter, onSkillChange,
  dayFilter, onDayChange, costFilter, onCostChange,
}: FiltersProps) {
  // On phones the day + cost + skill rows hide behind one toggle so the map
  // isn't buried under three rows of pills. Desktop always shows everything.
  const [moreOpen, setMoreOpen] = useState(false)
  const refinementCount =
    (dayFilter !== 'all' ? 1 : 0) + (skillFilter !== 'all' ? 1 : 0) + (costFilter !== 'all' ? 1 : 0)

  const refinements = (
    <div className="flex w-max items-center gap-1.5 mx-auto">
      <PillRow label="Day" options={DAY_OPTIONS} active={dayFilter} onSelect={onDayChange} pillSize="sm" />
      <PillRow label="Cost" options={COST_OPTIONS} active={costFilter} onSelect={onCostChange} pillSize="sm" />
      <PillRow label="Skill level" options={SKILL_OPTIONS} active={skillFilter} onSelect={onSkillChange} pillSize="sm" />
    </div>
  )

  return (
    <div className="flex w-full flex-col items-center gap-1.5 md:w-auto">
      <div className="flex items-center gap-1.5">
        <PillRow label="Venue type" options={TYPE_OPTIONS} active={typeFilter} onSelect={onTypeChange} pillSize="md" />
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => setMoreOpen(o => !o)}
          aria-expanded={moreOpen}
          aria-label={`${moreOpen ? 'Hide' : 'Show'} day, cost and skill filters${refinementCount > 0 ? `, ${refinementCount} active` : ''}`}
          className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full md:hidden ${
            moreOpen || refinementCount > 0 ? 'bg-primary text-primary-foreground shadow-[0_0_18px_-2px_oklch(0.82_0.17_75/0.55)]' : 'glass text-muted-foreground'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <AnimatePresence>
            {refinementCount > 0 && (
              <motion.span
                key={refinementCount}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                aria-hidden
                className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-foreground px-0.5 text-[9px] font-bold text-background"
              >
                {refinementCount}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {/* Desktop: always visible */}
      <div className="hidden md:block">{refinements}</div>

      {/* Phone: slides open under the type row */}
      <AnimatePresence initial={false}>
        {moreOpen && (
          <motion.div
            key="more"
            className="w-full overflow-x-auto md:hidden"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pb-1">{refinements}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
