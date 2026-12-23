'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

export type TraineeForm = {
  id?: number
  name: string
  email: string
  password: string
  phone: string
  status: 'active' | 'archived'
  slotTime: string
  days: string[]
  monthlyFee: string
  nextDueDate: string
  gender: string
  birthDate: string
  heightCm: string
  goal: string
  notes: string
}

const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']]
const input = 'w-full rounded-xl border border-ui-border-base bg-ui-bg-component px-4 py-3 text-base outline-none'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">{label}</span>
      {children}
    </label>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-ui-border-base p-4">
      <h2 className="text-sm font-bold">{title}</h2>
      {children}
    </section>
  )
}

/** One simple form for adding or editing a trainee; delete lives at the bottom. */
export function TraineeEditor({ initial }: { initial: TraineeForm }) {
  const router = useRouter()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isNew = !initial.id
  const set = <K extends keyof TraineeForm>(k: K, v: TraineeForm[K]) => setF((p) => ({ ...p, [k]: v }))

  const save = async () => {
    setBusy(true)
    setError(null)
    const res = await fetch('/api/coach/trainee', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...f,
        monthlyFee: f.monthlyFee ? Number(f.monthlyFee) : null,
        heightCm: f.heightCm ? Number(f.heightCm) : null,
      }),
    })
    const j = await res.json().catch(() => null)
    setBusy(false)
    if (!res.ok) return setError(j?.message ?? 'Could not save.')
    router.push('/coach/trainees')
    router.refresh()
  }

  const remove = async () => {
    if (!confirm(`Delete ${f.name}? Their workouts, meals, weight and attendance are deleted too. This cannot be undone.`)) return
    setBusy(true)
    const res = await fetch(`/api/coach/trainee?id=${initial.id}`, { method: 'DELETE' })
    setBusy(false)
    if (!res.ok) return setError('Could not delete.')
    router.push('/coach/trainees')
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <Section title="Basics">
        <Row label="Name"><input className={input} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" /></Row>
        <Row label="Phone"><input className={input} type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="98xxxxxxxx" /></Row>
        <Row label="Login email"><input className={input} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="name@gmail.com" /></Row>
        <Row label={isNew ? 'Password' : 'New password (leave empty to keep)'}>
          <input className={input} value={f.password} onChange={(e) => set('password', e.target.value)} placeholder={isNew ? 'At least 6 characters' : '••••••'} />
        </Row>
      </Section>

      <Section title="Training time">
        <Row label="Time"><input className={input} type="time" value={f.slotTime} onChange={(e) => set('slotTime', e.target.value)} /></Row>
        <div className="flex flex-wrap gap-2">
          {DAYS.map(([v, label]) => {
            const on = f.days.includes(v)
            return (
              <button key={v} type="button" onClick={() => set('days', on ? f.days.filter((d) => d !== v) : [...f.days, v])}
                className="rounded-full px-4 py-2 text-sm font-bold"
                style={on ? { background: 'var(--color-stat-blue)', color: '#0a0b0e' } : { border: '1px solid #23262d', color: '#94a3b8' }}>
                {label}
              </button>
            )
          })}
        </div>
      </Section>

      <Section title="Fees">
        <div className="grid grid-cols-2 gap-3">
          <Row label="Monthly fee (₹)"><input className={input} type="number" inputMode="numeric" value={f.monthlyFee} onChange={(e) => set('monthlyFee', e.target.value)} /></Row>
          <Row label="Next due"><input className={input} type="date" value={f.nextDueDate} onChange={(e) => set('nextDueDate', e.target.value)} /></Row>
        </div>
      </Section>

      <Section title="Body">
        <div className="grid grid-cols-2 gap-3">
          <Row label="Gender">
            <select className={input} value={f.gender} onChange={(e) => set('gender', e.target.value)}>
              <option value="">—</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
          </Row>
          <Row label="Height (cm)"><input className={input} type="number" inputMode="numeric" value={f.heightCm} onChange={(e) => set('heightCm', e.target.value)} /></Row>
          <Row label="Birthday"><input className={input} type="date" value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} /></Row>
          <Row label="Goal">
            <select className={input} value={f.goal} onChange={(e) => set('goal', e.target.value)}>
              <option value="">—</option><option value="build_muscle">Build muscle</option><option value="gain_strength">Gain strength</option><option value="fat_loss">Fat loss</option>
            </select>
          </Row>
        </div>
      </Section>

      <Section title="Coach notes (only you see these)">
        <textarea className={input} rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Injuries, preferences…" />
        {!isNew && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={f.status === 'archived'} onChange={(e) => set('status', e.target.checked ? 'archived' : 'active')} />
            Paused (hide from Today and lists, keep their history)
          </label>
        )}
      </Section>

      {error && <p className="text-center text-sm text-red-400">{error}</p>}
      <button type="button" disabled={busy} onClick={save} className="w-full rounded-2xl py-4 text-base font-black uppercase tracking-wide text-[#0a0b0e] disabled:opacity-50" style={{ background: 'var(--color-stat-blue)' }}>
        {busy ? 'Saving…' : isNew ? 'Add trainee' : 'Save changes'}
      </button>
      {!isNew && (
        <button type="button" disabled={busy} onClick={remove} className="w-full rounded-2xl border border-red-400/50 py-3 text-sm font-bold text-red-300">
          Delete trainee
        </button>
      )}
    </div>
  )
}

/** Quick body-weight entry (0.25 kg steps), for trainee or coach. */
export function WeightLogger({ clientId, last }: { clientId: number; last?: number | null }) {
  const router = useRouter()
  const [kg, setKg] = useState(last ? String(last) : '')
  const [date, setDate] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()))
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const save = async () => {
    const v = Math.round(Number(kg) * 4) / 4
    if (!v) return
    setState('saving')
    const res = await fetch('/api/body-measurements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client: clientId, measuredAt: `${date}T06:00:00+05:30`, weightKg: v }),
    })
    setState(res.ok ? 'saved' : 'error')
    if (res.ok) router.refresh()
  }
  return (
    <div className="mt-3 flex items-end gap-2">
      <label className="flex-1">
        <span className="mb-1 block text-[11px] text-ui-fg-muted">Weight (kg)</span>
        <input className="w-full rounded-xl border border-ui-border-base bg-ui-bg-base px-3 py-2.5 text-base outline-none" type="number" inputMode="decimal" step="0.25" value={kg} onChange={(e) => { setKg(e.target.value); setState('idle') }} placeholder="71.5" />
      </label>
      <label className="flex-1">
        <span className="mb-1 block text-[11px] text-ui-fg-muted">Date</span>
        <input className="w-full rounded-xl border border-ui-border-base bg-ui-bg-base px-3 py-2.5 text-base outline-none" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <button type="button" onClick={save} disabled={!kg || state === 'saving'} className="rounded-xl px-4 py-2.5 text-sm font-bold text-[#0a0b0e] disabled:opacity-40" style={{ background: 'var(--color-stat-blue)' }}>
        {state === 'saving' ? '…' : state === 'saved' ? '✓' : 'Save'}
      </button>
    </div>
  )
}
