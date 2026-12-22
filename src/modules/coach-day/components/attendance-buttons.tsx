'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

const OPTIONS = [
  { value: 'present', label: 'Present', icon: '✓', bg: '#c6f432', fg: '#0a0b0e' },
  { value: 'late', label: 'Late', icon: '⏱', bg: '#fbbf24', fg: '#0a0b0e' },
  { value: 'absent', label: 'Absent', icon: '✕', bg: '#f87171', fg: '#0a0b0e' },
] as const

/** Three big tap targets; the chosen one stays highlighted. */
export function AttendanceButtons({ clientId, current }: { clientId: number; current: string | null }) {
  const router = useRouter()
  const [value, setValue] = useState(current)
  const [busy, setBusy] = useState(false)

  const mark = async (status: string) => {
    setBusy(true)
    setValue(status)
    const res = await fetch('/api/coach/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, status }),
    })
    setBusy(false)
    if (!res.ok) setValue(current)
    router.refresh()
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {OPTIONS.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            disabled={busy}
            onClick={() => mark(o.value)}
            className="rounded-xl py-3 text-sm font-bold transition-colors"
            style={
              active
                ? { background: o.bg, color: o.fg }
                : { background: 'transparent', color: '#94a3b8', border: '1px solid #23262d' }
            }
          >
            {o.icon} {o.label}
          </button>
        )
      })}
    </div>
  )
}
