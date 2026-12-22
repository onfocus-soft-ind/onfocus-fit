'use client'

import { useRouter } from 'next/navigation'
import React, { useRef, useState } from 'react'

/** Resize an image file to a square JPEG data URL (center crop). Keeps photos ~20–40 KB. */
async function toAvatar(file: File, size = 256): Promise<string> {
  const img = await createImageBitmap(file)
  const side = Math.min(img.width, img.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
  return canvas.toDataURL('image/jpeg', 0.8)
}

export function Avatar({ src, name, size = 56 }: { src?: string | null; name?: string | null; size?: number }) {
  const initials = (name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ''} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="flex shrink-0 items-center justify-center rounded-full font-bold text-[#0a0b0e]" style={{ width: size, height: size, background: 'var(--color-stat-blue)', fontSize: size / 2.6 }}>
      {initials}
    </div>
  )
}

type Field = { name: string; label: string; type?: 'text' | 'tel' | 'number' | 'date' | 'textarea' | 'select'; options?: { label: string; value: string }[]; placeholder?: string }

/** Generic profile editor: photo + fields, PATCHes `endpoint`. Nested keys use dots ("profile.heightCm"). */
export function ProfileForm({ endpoint, initial, fields, done }: { endpoint: string; initial: Record<string, unknown>; fields: Field[]; done: string }) {
  const router = useRouter()
  const [values, setValues] = useState<Record<string, unknown>>(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const fileRef = useRef<HTMLInputElement>(null)
  const set = (k: string, v: unknown) => { setValues((p) => ({ ...p, [k]: v })); setState('idle') }

  const save = async () => {
    setState('saving')
    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(values)) {
      const parts = k.split('.')
      let o = body
      parts.slice(0, -1).forEach((p) => { o = (o[p] as Record<string, unknown>) ??= {} })
      o[parts.at(-1)!] = v === '' ? null : v
    }
    const res = await fetch(endpoint, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    setState(res.ok ? 'saved' : 'error')
    if (res.ok) { router.push(done); router.refresh() }
  }

  const input = 'w-full rounded-xl border border-ui-border-base bg-ui-bg-component px-4 py-3 text-base outline-none'
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} className="relative">
          <Avatar src={values.photo as string} name={values.name as string} size={112} />
          <span className="absolute bottom-0 right-0 rounded-full px-2 py-1 text-xs font-bold text-[#0a0b0e]" style={{ background: 'var(--color-stat-blue)' }}>📷</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set('photo', await toAvatar(f)) }} />
        <span className="text-xs text-ui-fg-muted">Tap to change photo</span>
      </div>
      {fields.map((f) => (
        <label key={f.name} className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">{f.label}</span>
          {f.type === 'textarea' ? (
            <textarea rows={4} className={input} value={(values[f.name] as string) ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
          ) : f.type === 'select' ? (
            <select className={input} value={(values[f.name] as string) ?? ''} onChange={(e) => set(f.name, e.target.value)}>
              <option value="">—</option>
              {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input
              className={input}
              type={f.type ?? 'text'}
              placeholder={f.placeholder}
              value={(values[f.name] as string | number) ?? ''}
              onChange={(e) => set(f.name, f.type === 'number' ? (e.target.value ? Number(e.target.value) : '') : e.target.value)}
            />
          )}
        </label>
      ))}
      <button type="button" disabled={state === 'saving'} onClick={save} className="w-full rounded-2xl py-4 text-base font-black uppercase tracking-wide text-[#0a0b0e]" style={{ background: 'var(--color-stat-blue)' }}>
        {state === 'saving' ? 'Saving…' : 'Save'}
      </button>
      {state === 'error' && <p className="text-center text-sm text-red-400">Could not save. Try again.</p>}
    </div>
  )
}
