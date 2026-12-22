'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useMemo, useState } from 'react'

export type SessionExercise = {
  rowId: number
  exerciseId: number | null
  name: string
  timed: boolean
  sets: number
  targetReps: string | null
  targetKg: string | null
  targetSec: number | null
  lastKg: number | null
  lastReps: string | null
  lastSets: string[]
  lastDate: string | null
}

export type Logged = { exIdx: number; setNo: number; kg: number | null; reps: number | null; sec: number | null }

const num = (v: string | number | null | undefined, fallback: number) => {
  const n = Number.parseFloat(String(v ?? '').split('-')[0])
  return Number.isFinite(n) ? n : fallback
}

function Stepper({ label, value, step, onChange, unit }: { label: string; value: number; step: number; onChange: (v: number) => void; unit: string }) {
  const btn = 'h-16 w-16 shrink-0 rounded-2xl border border-white/10 bg-white/5 text-3xl font-bold active:scale-95'
  return (
    <div>
      <div className="mb-1 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white/50">{label}</div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} onClick={() => onChange(Math.max(0, +(value - step).toFixed(2)))}>−</button>
        <div className="flex-1 text-center">
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => onChange(num(e.target.value, 0))}
            className="w-full bg-transparent text-center font-display text-6xl font-black outline-none"
          />
          <div className="-mt-1 text-xs text-white/40">{unit}</div>
        </div>
        <button type="button" className={btn} onClick={() => onChange(+(value + step).toFixed(2))}>+</button>
      </div>
    </div>
  )
}

/** Coach-driven 1-hour session: one big screen per set, Save → next, Finish at the end. */
export function SessionLogger({
  clientId,
  clientName,
  workoutId,
  workoutTitle,
  exercises,
  existingLogId,
  initialLogged = [],
}: {
  clientId: number
  clientName: string
  workoutId: number
  workoutTitle: string
  exercises: SessionExercise[]
  existingLogId: number | null
  initialLogged?: Logged[]
}) {
  const router = useRouter()
  const [logId, setLogId] = useState<number | null>(existingLogId)
  // Resume where the session left off: first exercise that still has sets to do.
  const resumeAt = (() => {
    for (let i = 0; i < exercises.length; i++) {
      const doneSets = initialLogged.filter((l) => l.exIdx === i).length
      if (doneSets < exercises[i].sets) return { ex: i, set: doneSets + 1 }
    }
    return { ex: exercises.length, set: 1 }
  })()
  const [exIdx, setExIdx] = useState(resumeAt.ex)
  const [setNo, setSetNo] = useState(resumeAt.set)
  const [logged, setLogged] = useState<Logged[]>(initialLogged)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [started] = useState(() => Date.now())
  const [now, setNow] = useState(Date.now())
  const done = exIdx >= exercises.length
  const ex = exercises[Math.min(exIdx, exercises.length - 1)]

  const [kg, setKg] = useState(0)
  const [reps, setReps] = useState(0)
  const [sec, setSec] = useState(0)

  // Prefill each new exercise from last time, else the plan target.
  useEffect(() => {
    if (!ex) return
    setKg(num(ex.lastKg ?? ex.targetKg, 0))
    setReps(num(ex.lastReps ?? ex.targetReps, 8))
    setSec(ex.targetSec ?? 45)
  }, [exIdx]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Open (or reuse) the workout log for this session.
  useEffect(() => {
    if (logId) return
    fetch('/api/workout-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workout: workoutId, client: clientId, startedAt: new Date().toISOString() }),
    })
      .then((r) => r.json())
      .then((j) => (j?.doc?.id ? setLogId(j.doc.id) : setError('Could not start the session.')))
      .catch(() => setError('Could not start the session.'))
  }, [logId, workoutId, clientId])

  const elapsed = Math.floor((now - started) / 1000)
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`
  const totalSets = useMemo(() => exercises.reduce((n, e) => n + e.sets, 0), [exercises])
  const thisEx = logged.filter((l) => l.exIdx === exIdx)

  const advance = () => {
    if (setNo < ex.sets) setSetNo(setNo + 1)
    else {
      setExIdx(exIdx + 1)
      setSetNo(1)
    }
  }

  const save = async () => {
    if (!logId) return
    setSaving(true)
    setError(null)
    const body = {
      session: logId,
      client: clientId,
      exercise: ex.exerciseId,
      exerciseName: ex.name,
      exerciseRow: ex.rowId,
      setNumber: setNo,
      setType: 'normal',
      completedAt: new Date().toISOString(),
      ...(ex.timed ? { durationSec: sec } : { weightLeft: kg || null, repsLeft: String(reps), isBodyweight: kg === 0 }),
    }
    const res = await fetch('/api/set-logs/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    setSaving(false)
    if (!res.ok) {
      setError('Save failed — check connection and tap again.')
      return
    }
    setLogged([...logged.filter((l) => !(l.exIdx === exIdx && l.setNo === setNo)), { exIdx, setNo, kg: ex.timed ? null : kg, reps: ex.timed ? null : reps, sec: ex.timed ? sec : null }])
    advance()
  }

  const finish = async () => {
    if (!logId) return
    setSaving(true)
    const res = await fetch(`/api/workout-logs/${logId}/finish`, { method: 'POST' })
    await fetch(`/api/clients/${clientId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lastWorkoutAt: new Date().toISOString() }),
    }).catch(() => null)
    setSaving(false)
    if (res.ok) router.push('/coach')
    else setError('Could not finish — tap again.')
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0a0b0e] text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top)+12px)]">
        <button type="button" onClick={() => router.push('/coach')} className="text-sm text-white/50">✕ Close</button>
        <div className="text-center">
          <div className="text-sm font-bold">{clientName}</div>
          <div className="text-[11px] text-white/50">{workoutTitle}</div>
        </div>
        <div className="font-mono text-sm" style={{ color: 'var(--color-stat-blue)' }}>{clock}</div>
      </div>
      <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all" style={{ width: `${(logged.length / totalSets) * 100}%`, background: 'var(--color-stat-blue)' }} />
      </div>

      {!done ? (
        <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-5">
          <div className="text-xs font-semibold uppercase tracking-[0.25em] text-white/40">
            Exercise {exIdx + 1}/{exercises.length} · Set {setNo}/{ex.sets}
          </div>
          <h1 className="mt-1 font-display text-4xl font-black uppercase italic leading-none">{ex.name}</h1>
          <div className="mt-1 text-xs text-white/50">
            Plan: {ex.sets} × {ex.timed ? `${ex.targetSec ?? 45}s` : `${ex.targetReps ?? '—'}${ex.targetKg ? ` @ ${ex.targetKg} kg` : ''}`}
          </div>
          {ex.lastSets.length > 0 && (
            <div className="mt-2 text-xs text-white/50">
              Last time{ex.lastDate ? ` (${ex.lastDate})` : ''}:{' '}
              {ex.lastSets.map((s, i) => (
                <span key={i} className="mr-1 inline-block rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-white/70">{s}</span>
              ))}
            </div>
          )}
          {thisEx.length > 0 && (
            <div className="mt-2 text-xs" style={{ color: 'var(--color-stat-blue)' }}>
              Today:{' '}
              {thisEx.map((l) => (
                <span key={l.setNo} className="mr-1 inline-block rounded-md bg-white/5 px-1.5 py-0.5 font-mono">
                  {l.sec != null ? `${l.sec}s` : l.kg ? `${l.kg}×${l.reps}` : `BW×${l.reps}`}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-1 flex-col justify-center gap-8">
            {ex.timed ? (
              <Stepper label="Seconds" value={sec} step={5} onChange={setSec} unit="sec" />
            ) : (
              <>
                <Stepper label="Weight" value={kg} step={2.5} onChange={setKg} unit="kg (0 = bodyweight)" />
                <Stepper label="Reps" value={reps} step={1} onChange={setReps} unit="reps" />
              </>
            )}
          </div>

          {error && <p className="mb-2 text-center text-sm text-red-400">{error}</p>}
          <button
            type="button"
            onClick={save}
            disabled={saving || !logId}
            className="w-full rounded-2xl py-5 text-lg font-black uppercase tracking-wide text-[#0a0b0e] disabled:opacity-50"
            style={{ background: 'var(--color-stat-blue)' }}
          >
            {saving ? 'Saving…' : setNo < ex.sets ? `Save set ${setNo} → next` : exIdx + 1 < exercises.length ? 'Save → next exercise' : 'Save last set'}
          </button>
          <div className="mt-3 flex justify-between text-sm text-white/50">
            <button type="button" disabled={exIdx === 0 && setNo === 1} onClick={() => (setNo > 1 ? setSetNo(setNo - 1) : (setExIdx(exIdx - 1), setSetNo(exercises[exIdx - 1].sets)))}>
              ← Back
            </button>
            <button type="button" onClick={advance}>Skip set →</button>
            <button type="button" onClick={() => { setExIdx(exIdx + 1); setSetNo(1) }}>Skip exercise ⇥</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-6">
          <h1 className="font-display text-4xl font-black uppercase italic">Session summary</h1>
          <p className="text-sm text-white/50">{logged.length} sets in {clock}</p>
          <div className="mt-4 flex-1 space-y-3 overflow-auto">
            {exercises.map((e, i) => {
              const sets = logged.filter((l) => l.exIdx === i)
              return (
                <div key={e.rowId} className="rounded-xl border border-white/10 p-3">
                  <div className="font-bold">{e.name}</div>
                  <div className="mt-1 font-mono text-sm text-white/70">
                    {sets.length ? sets.map((l) => (l.sec != null ? `${l.sec}s` : l.kg ? `${l.kg}×${l.reps}` : `BW×${l.reps}`)).join('  ·  ') : 'skipped'}
                  </div>
                </div>
              )
            })}
          </div>
          {error && <p className="mb-2 text-center text-sm text-red-400">{error}</p>}
          <button
            type="button"
            onClick={finish}
            disabled={saving}
            className="mt-4 w-full rounded-2xl py-5 text-lg font-black uppercase tracking-wide text-[#0a0b0e]"
            style={{ background: 'var(--color-stat-blue)' }}
          >
            {saving ? 'Submitting…' : '✓ Finish & submit session'}
          </button>
          <button type="button" className="mt-3 text-sm text-white/50" onClick={() => { setExIdx(exercises.length - 1); setSetNo(1) }}>
            ← Add more sets
          </button>
        </div>
      )}
    </div>
  )
}
