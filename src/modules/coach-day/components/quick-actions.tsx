'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

export function MarkPaidButton({ clientId }: { clientId: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!confirm('Record this month’s fee as paid today?')) return
        setBusy(true)
        await fetch('/api/coach/pay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId }),
        })
        setBusy(false)
        router.refresh()
      }}
      className="rounded-xl py-3 text-sm font-bold text-[#0a0b0e]"
      style={{ background: 'var(--color-stat-blue)' }}
    >
      {busy ? 'Saving…' : '₹ Mark paid'}
    </button>
  )
}

const TEMPLATES = [
  'Great session today! Proud of your effort 💪',
  'See you tomorrow morning — sleep early tonight.',
  'You missed today. Everything ok? Let’s get back on track.',
  'Remember to log your meals today 🥗',
  'Fee reminder: this month’s fee is due. Thank you!',
]

const waNumber = (phone?: string | null) => {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return null
  return digits.length === 10 ? `91${digits}` : digits
}

export function MessageComposer({ trainees }: { trainees: { id: number; name: string; phone?: string | null }[] }) {
  const [to, setTo] = useState<string>('all')
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const send = async () => {
    setState('sending')
    const res = await fetch('/api/coach/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: to === 'all' ? null : Number(to), text }),
    })
    setState(res.ok ? 'sent' : 'error')
    // Hand off to WhatsApp with the text ready; "Everyone" opens WhatsApp's contact picker.
    const person = trainees.find((t) => String(t.id) === to)
    const num = person ? waNumber(person.phone) : null
    const url = `https://wa.me/${num ?? ''}?text=${encodeURIComponent(text)}`
    window.open(url, '_blank')
    if (res.ok) setText('')
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">To</div>
        <div className="flex flex-wrap gap-2">
          {[{ id: 'all', name: 'Everyone' }, ...trainees.map((t) => ({ id: String(t.id), name: t.name.split(' ')[0] }))].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTo(t.id)}
              className="rounded-full px-4 py-2 text-sm font-semibold"
              style={to === t.id ? { background: 'var(--color-stat-blue)', color: '#0a0b0e' } : { border: '1px solid #23262d', color: '#94a3b8' }}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Quick messages</div>
        <div className="space-y-2">
          {TEMPLATES.map((t) => (
            <button key={t} type="button" onClick={() => setText(t)} className="block w-full rounded-xl border border-ui-border-base px-3 py-2 text-left text-sm text-ui-fg-subtle">
              {t}
            </button>
          ))}
        </div>
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setState('idle') }}
        rows={4}
        maxLength={500}
        placeholder="Or type your own message…"
        className="w-full rounded-xl border border-ui-border-base bg-ui-bg-component p-3 text-base outline-none"
      />
      <button
        type="button"
        disabled={!text.trim() || state === 'sending'}
        onClick={send}
        className="w-full rounded-2xl py-4 text-base font-black uppercase tracking-wide text-[#0a0b0e] disabled:opacity-40"
        style={{ background: 'var(--color-stat-blue)' }}
      >
        {state === 'sending' ? 'Opening…' : '🟢 Send on WhatsApp'}
      </button>
      {state === 'sent' && <p className="text-center text-sm" style={{ color: 'var(--color-stat-blue)' }}>✓ Opened WhatsApp — tap send there. A copy is also saved in their app.</p>}
      {state === 'error' && <p className="text-center text-sm text-red-400">Could not send. Try again.</p>}
    </div>
  )
}
