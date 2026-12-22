import React from 'react'

/** FORGE branding for the coach console (replaces Payload's logo and icon). */
export function AdminLogo() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 12, height: 40, background: '#c6f432', transform: 'skewX(-14deg)', borderRadius: 3 }} />
        <span style={{ fontSize: 44, fontWeight: 900, fontStyle: 'italic', letterSpacing: '0.08em', color: '#fff' }}>FORGE</span>
      </div>
      <span style={{ fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#c6f432' }}>Coach console</span>
    </div>
  )
}

export function AdminIcon() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ width: 5, height: 18, background: '#c6f432', transform: 'skewX(-14deg)', borderRadius: 2 }} />
      <span style={{ fontWeight: 900, fontStyle: 'italic', color: '#fff', fontSize: 18 }}>F</span>
    </span>
  )
}

/** Quick links shown above the dashboard collections. */
export function CoachHome() {
  const link = (href: string, label: string, sub: string, primary = false) => (
    <a
      href={href}
      style={{
        display: 'block', padding: '18px 20px', borderRadius: 16, textDecoration: 'none',
        background: primary ? '#c6f432' : '#15171c', color: primary ? '#0a0b0e' : '#e8eaed',
        border: '1px solid #23262d',
      }}
    >
      <div style={{ fontWeight: 800, fontSize: 16 }}>{label}</div>
      <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>{sub}</div>
    </a>
  )
  return (
    <div style={{ marginBottom: 32 }}>
      <h1 style={{ fontSize: 32, fontWeight: 900, fontStyle: 'italic', margin: '0 0 4px' }}>Welcome back, Coach</h1>
      <p style={{ opacity: 0.6, margin: '0 0 20px' }}>Your team, plans, fees and messages in one place.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        {link('/rewards', 'Team & leaderboard', 'Attendance, XP, fee status, insights', true)}
        {link('/admin/collections/clients', 'Trainees', 'Profiles, fees, notes, invites')}
        {link('/admin/collections/plans', 'Plans', 'Build and assign workouts')}
        {link('/admin/collections/coach-messages/create', 'Send a message', 'Motivation or guidance, pushed to phones')}
        {link('/admin/collections/exercises', 'Exercise library', 'Your exercises and videos')}
      </div>
    </div>
  )
}

/** The console's dashboard is replaced by the simple coach app. */
export async function DashboardRedirect(): Promise<null> {
  const { redirect } = await import('next/navigation')
  redirect('/coach')
  return null
}
