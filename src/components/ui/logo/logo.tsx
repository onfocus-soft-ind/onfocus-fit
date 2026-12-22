import React from 'react'
import { joinClasses } from '@/lib/class-names'

/** FORGE wordmark: condensed display type with a lime spark bar. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={joinClasses('inline-flex items-center gap-2 font-display', className)} aria-label="FORGE">
      <span className="h-[0.9em] w-[0.28em] skew-x-[-14deg] rounded-sm" style={{ background: 'var(--color-stat-blue)' }} />
      <span className="text-[1em] font-black italic leading-none tracking-[0.08em] text-white">FORGE</span>
    </span>
  )
}

/** Small product-of watermark. */
export function MadeBy({ className }: { className?: string }) {
  return (
    <span className={joinClasses('text-[10px] uppercase tracking-[0.25em] text-white/40', className)}>
      by OnFocus
    </span>
  )
}
