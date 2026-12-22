'use client'

import React, { useMemo, useState } from 'react'

export type LibraryExercise = { id: number; name: string; group: string; cardio: boolean }

const GROUPS = ['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core', 'Cardio']

/** Full-screen picker: body-part chips, search, tap to choose, or create a new one. */
export function ExercisePicker({
  library,
  title,
  onPick,
  onClose,
}: {
  library: LibraryExercise[]
  title: string
  onPick: (ex: LibraryExercise) => void
  onClose: () => void
}) {
  const [group, setGroup] = useState<string>('Legs')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return library
      .filter((e) => (term ? e.name.toLowerCase().includes(term) : e.group === group))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [library, group, q])

  const create = async () => {
    setCreating(true)
    const res = await fetch('/api/exercises', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: q.trim(), muscleGroup: group, trackingType: group === 'Cardio' ? 'cardio' : 'strength' }),
    })
    const json = await res.json().catch(() => null)
    setCreating(false)
    if (json?.doc?.id) onPick({ id: json.doc.id, name: json.doc.name, group, cardio: group === 'Cardio' })
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#0a0b0e] px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-[calc(env(safe-area-inset-top)+12px)] text-white">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-2xl font-black uppercase italic">{title}</h2>
        <button type="button" onClick={onClose} className="px-2 py-1 text-sm text-white/60">✕ Cancel</button>
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search exercise…"
        className="mb-3 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-base outline-none"
      />
      {!q && (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className="shrink-0 rounded-full px-4 py-2 text-sm font-bold"
              style={group === g ? { background: 'var(--color-stat-blue)', color: '#0a0b0e' } : { border: '1px solid #23262d', color: '#94a3b8' }}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      <div className="flex-1 space-y-2 overflow-y-auto">
        {list.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onPick(e)}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4 text-left text-base font-semibold active:bg-white/10"
          >
            {e.name}
            <span className="text-xs font-normal text-white/40">{e.group}</span>
          </button>
        ))}
        {q.trim() && !list.some((e) => e.name.toLowerCase() === q.trim().toLowerCase()) && (
          <button
            type="button"
            disabled={creating}
            onClick={create}
            className="w-full rounded-xl border border-dashed px-4 py-4 text-left text-base font-semibold"
            style={{ borderColor: 'var(--color-stat-blue)', color: 'var(--color-stat-blue)' }}
          >
            {creating ? 'Adding…' : `+ Add “${q.trim()}” to ${group}`}
          </button>
        )}
      </div>
    </div>
  )
}

/** Big Start/Stop timer for holds (plank etc.): Stop writes the seconds. */
export function HoldTimer({ onStop }: { onStop: (sec: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  React.useEffect(() => {
    if (!startedAt) return
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [startedAt])
  const running = startedAt !== null
  const elapsed = running ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
  return (
    <button
      type="button"
      onClick={() => {
        if (running) {
          onStop(elapsed)
          setStartedAt(null)
        } else {
          const t = Date.now()
          setNow(t)
          setStartedAt(t)
        }
      }}
      className="mx-auto mb-4 flex h-28 w-28 flex-col items-center justify-center rounded-full text-lg font-black uppercase"
      style={running ? { background: '#f87171', color: '#0a0b0e' } : { border: '3px solid var(--color-stat-blue)', color: 'var(--color-stat-blue)' }}
    >
      {running ? <><span className="text-3xl">{elapsed}s</span><span className="text-xs">Stop</span></> : '▶ Start'}
    </button>
  )
}
