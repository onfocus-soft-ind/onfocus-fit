'use client'

import React, { useState } from 'react'
import { ExercisePicker, type LibraryExercise } from './exercise-picker'
import { fmtDuration } from '@/modules/coach-day/format'

type Row = { rowId: number; exerciseId: number; name: string; group: string; timed: boolean; sets: number; reps: string; kg: number | null; sec: number | null }
type Day = { workoutId: number; title: string; rows: Row[] }

function Mini({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="flex-1 rounded-xl bg-ui-bg-base p-1.5 text-center">
      <div className="text-[10px] uppercase tracking-wide text-ui-fg-muted">{label}</div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onMinus} className="h-9 w-9 rounded-lg text-xl font-bold active:bg-white/10">−</button>
        <span className="text-base font-bold">{value}</span>
        <button type="button" onClick={onPlus} className="h-9 w-9 rounded-lg text-xl font-bold active:bg-white/10">+</button>
      </div>
    </div>
  )
}

/** Days → exercises with +/- for sets, reps, kg (or time). Every tap saves immediately. */
export function PlanEditor({ clientId, initial, library, others }: { clientId: number; initial: Day[]; library: LibraryExercise[]; others: { id: number; name: string }[] }) {
  const [days, setDays] = useState(initial)
  const [open, setOpen] = useState<number | null>(initial[0]?.workoutId ?? null)
  const [pickFor, setPickFor] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copyOpen, setCopyOpen] = useState(false)

  const call = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    const res = await fetch('/api/coach/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, ...body }) })
    const j = await res.json().catch(() => null)
    setBusy(false)
    if (!res.ok) { setError(j?.message ?? 'Could not save.'); return null }
    setDays(j.days)
    return j.days as Day[]
  }

  // Optimistic local change, then save.
  const tweak = (workoutId: number, row: Row, patch: Partial<Row>) => {
    setDays((ds) => ds.map((d) => (d.workoutId !== workoutId ? d : { ...d, rows: d.rows.map((r) => (r.rowId === row.rowId ? { ...r, ...patch } : r)) })))
    fetch('/api/coach/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, action: 'updateRow', rowId: row.rowId, ...patch }) })
  }
  const repsNum = (r: string) => Number(String(r).split('-').pop()) || 10

  return (
    <div className="space-y-3">
      {pickFor !== null && (
        <ExercisePicker library={library} title="Add exercise" onClose={() => setPickFor(null)}
          onPick={async (ex) => { const w = pickFor; setPickFor(null); await call({ action: 'addExercise', workoutId: w, exerciseId: ex.id }) }} />
      )}

      {days.length === 0 && <p className="rounded-2xl border border-dashed border-ui-border-base p-6 text-center text-sm text-ui-fg-muted">No days yet. Add Day A to start.</p>}

      {days.map((d) => {
        const isOpen = open === d.workoutId
        return (
          <div key={d.workoutId} className="overflow-hidden rounded-2xl border border-ui-border-base bg-ui-bg-component">
            <button type="button" onClick={() => setOpen(isOpen ? null : d.workoutId)} className="flex w-full items-center justify-between px-4 py-4 text-left">
              <div>
                <div className="text-lg font-bold">{d.title}</div>
                <div className="text-xs text-ui-fg-muted">{d.rows.length} exercise{d.rows.length === 1 ? '' : 's'}{d.rows.length ? ` · ${d.rows.slice(0, 3).map((r) => r.name).join(', ')}${d.rows.length > 3 ? '…' : ''}` : ''}</div>
              </div>
              <span className="text-ui-fg-muted">{isOpen ? '▲' : '▼'}</span>
            </button>

            {isOpen && (
              <div className="space-y-2 border-t border-ui-border-base p-3">
                {d.rows.map((r, i) => (
                  <div key={r.rowId} className="rounded-xl border border-ui-border-base p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{i + 1}. {r.name}</div>
                        <div className="text-[11px] text-ui-fg-muted">{r.group}</div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button type="button" disabled={busy || i === 0} onClick={() => call({ action: 'moveRow', rowId: r.rowId, dir: -1 })} className="h-9 w-9 rounded-lg border border-ui-border-base disabled:opacity-30">↑</button>
                        <button type="button" disabled={busy || i === d.rows.length - 1} onClick={() => call({ action: 'moveRow', rowId: r.rowId, dir: 1 })} className="h-9 w-9 rounded-lg border border-ui-border-base disabled:opacity-30">↓</button>
                        <button type="button" disabled={busy} onClick={() => { if (confirm(`Remove ${r.name} from ${d.title}?`)) call({ action: 'removeRow', rowId: r.rowId }) }} className="h-9 w-9 rounded-lg border border-red-400/40 text-red-300">✕</button>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Mini label="Sets" value={String(r.sets)} onMinus={() => tweak(d.workoutId, r, { sets: Math.max(1, r.sets - 1) })} onPlus={() => tweak(d.workoutId, r, { sets: r.sets + 1 })} />
                      {r.timed ? (
                        <Mini label="Time" value={fmtDuration(r.sec ?? 45)}
                          onMinus={() => tweak(d.workoutId, r, { sec: Math.max(5, (r.sec ?? 45) - ((r.sec ?? 45) >= 120 ? 60 : 5)) })}
                          onPlus={() => tweak(d.workoutId, r, { sec: (r.sec ?? 45) + ((r.sec ?? 45) >= 120 ? 60 : 5) })} />
                      ) : (
                        <>
                          <Mini label="Reps" value={String(repsNum(r.reps))} onMinus={() => tweak(d.workoutId, r, { reps: String(Math.max(1, repsNum(r.reps) - 1)) })} onPlus={() => tweak(d.workoutId, r, { reps: String(repsNum(r.reps) + 1) })} />
                          <Mini label="Kg" value={r.kg ? String(r.kg) : 'BW'} onMinus={() => tweak(d.workoutId, r, { kg: Math.max(0, (r.kg ?? 0) - 2.5) || null })} onPlus={() => tweak(d.workoutId, r, { kg: (r.kg ?? 0) + 2.5 })} />
                        </>
                      )}
                    </div>
                  </div>
                ))}
                <button type="button" disabled={busy} onClick={() => setPickFor(d.workoutId)} className="w-full rounded-xl py-3 text-sm font-bold text-[#0a0b0e]" style={{ background: 'var(--color-stat-blue)' }}>
                  + Add exercise
                </button>
                <div className="flex justify-between pt-1 text-xs text-ui-fg-muted">
                  <button type="button" onClick={() => { const t = prompt('Day name', d.title); if (t?.trim()) call({ action: 'renameDay', workoutId: d.workoutId, title: t.trim() }) }}>✏️ Rename day</button>
                  <button type="button" className="text-red-300" onClick={() => { if (confirm(`Remove ${d.title} from the plan? Past sessions stay in history.`)) call({ action: 'removeDay', workoutId: d.workoutId }) }}>Remove day</button>
                </div>
              </div>
            )}
          </div>
        )
      })}

      <button type="button" disabled={busy} onClick={async () => { const ds = await call({ action: 'addDay' }); if (ds?.length) setOpen(ds.at(-1)!.workoutId) }}
        className="w-full rounded-2xl border border-dashed border-ui-border-base py-4 text-sm font-semibold text-ui-fg-subtle">
        + Add day
      </button>

      {others.length > 0 && (
        <div className="rounded-2xl border border-ui-border-base p-4">
          <button type="button" onClick={() => setCopyOpen(!copyOpen)} className="w-full text-left text-sm font-semibold">📋 Copy plan from another trainee {copyOpen ? '▲' : '▼'}</button>
          {copyOpen && (
            <div className="mt-3 flex flex-wrap gap-2">
              {others.map((o) => (
                <button key={o.id} type="button" disabled={busy}
                  onClick={async () => { if (confirm(`Replace this plan with ${o.name}'s plan?`)) { const ds = await call({ action: 'copyFrom', fromClientId: o.id }); if (ds) { setOpen(ds[0]?.workoutId ?? null); setCopyOpen(false) } } }}
                  className="rounded-full border border-ui-border-base px-4 py-2 text-sm">{o.name}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {busy && <p className="text-center text-xs text-ui-fg-muted">Saving…</p>}
      {error && <p className="text-center text-sm text-red-400">{error}</p>}
      <p className="pt-2 text-center text-xs text-ui-fg-muted">Sessions go Day A → B → C → A… On the day you can still change anything.</p>
    </div>
  )
}
