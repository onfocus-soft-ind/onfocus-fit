'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import React, { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Logo, MadeBy } from '@/components/ui/logo'
import { Surface } from '@/components/ui/surface'

export default function LoginPage() {
  const t = useTranslations('login')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/clients/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(data?.errors?.[0]?.message || t('invalidCredentials'))
        return
      }
      // cookie payload-token ustawione przez Payload — przechodzimy do dashboardu
      router.push('/')
      router.refresh()
    } catch {
      setError(t('genericError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-end overflow-hidden px-5 pb-10 pt-6 sm:items-center sm:justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1400&q=70"
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0b0e] via-[#0a0b0e]/80 to-[#0a0b0e]/20" />
      <div className="relative mb-6 w-full max-w-sm">
        <Logo className="text-5xl" />
        <p className="mt-3 font-display text-2xl font-bold uppercase italic leading-tight text-white">
          Every rep counts.<br />
          <span style={{ color: 'var(--color-stat-blue)' }}>Every rep is counted.</span>
        </p>
      </div>
      <Surface as="form" className="relative w-full max-w-sm border border-white/10 bg-black/50 p-6 backdrop-blur-xl sm:p-8" onSubmit={onSubmit}>
        <h1 className="text-xl font-semibold text-ui-fg-base">{t('title')}</h1>
        <p className="mt-1 mb-6 text-sm text-ui-fg-muted">{t('subtitle')}</p>

        {error && <Alert className="mb-4">{error}</Alert>}

        <Field label={t('emailLabel')} htmlFor="email" className="mb-4">
          <Input
            className="w-full"
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label={t('passwordLabel')} htmlFor="password" className="mb-4">
          <Input
            className="w-full"
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>

        <Button className="mt-2 w-full" type="submit" disabled={loading}>
          {loading ? t('loggingIn') : t('button')}
        </Button>
      </Surface>
      <a href="/admin/login?redirect=%2Fcoach" className="relative mt-4 w-full max-w-sm text-center text-xs text-white/60 underline-offset-4 hover:underline">
        Coach? Sign in to the coach console →
      </a>
      <MadeBy className="relative mt-6 block w-full text-center" />
    </div>
  )
}
