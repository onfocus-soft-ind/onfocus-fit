'use client'

import React, { useEffect, useState } from 'react'

const b64ToBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** One-tap opt-in for coach reminders. On iPhone this only works from the Home Screen app. */
export function EnablePush() {
  const [state, setState] = useState<'idle' | 'on' | 'unsupported' | 'blocked' | 'busy'>('idle')

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setState('unsupported')
    if (Notification.permission === 'denied') return setState('blocked')
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => sub && setState('on'))
  }, [])

  const enable = async () => {
    setState('busy')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return setState('blocked')
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      })
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      })
      setState(res.ok ? 'on' : 'idle')
    } catch {
      setState('idle')
    }
  }

  if (state === 'on') return <p className="text-xs text-ui-fg-muted">🔔 Coach reminders are on for this device.</p>
  if (state === 'unsupported')
    return <p className="text-xs text-ui-fg-muted">🔔 To get coach reminders on iPhone: Share → Add to Home Screen, then open FORGE from there.</p>
  if (state === 'blocked') return <p className="text-xs text-ui-fg-muted">🔔 Notifications are blocked — enable them in your phone settings.</p>
  return (
    <button
      type="button"
      onClick={enable}
      disabled={state === 'busy'}
      className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-[#0a0b0e]"
      style={{ background: 'var(--color-stat-blue)' }}
    >
      🔔 Turn on daily coach reminders
    </button>
  )
}
