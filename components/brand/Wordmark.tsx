import { cn } from '@/lib/utils'

// Live-text wordmark: Barlow Condensed 800 italic, VOLLEY in cream, MAPS in amber.
// The outlined SVG version in public/brand/ is generated from the same font.
export default function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-display font-extrabold italic uppercase leading-none tracking-[0.01em]', className)}>
      <span className="text-foreground">Volley</span>
      <span className="text-primary">Maps</span>
    </span>
  )
}
