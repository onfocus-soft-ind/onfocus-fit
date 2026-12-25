import Link from 'next/link'
import { requireCoach } from '@/modules/coach-day/auth'
import { Logo } from '@/components/ui/logo'
import { loadCoachDay } from '@/modules/coach-day/server'
import { AttendanceButtons } from '@/modules/coach-day/components/attendance-buttons'

export const dynamic = 'force-dynamic'

const fmtTime = (t: string | null) => {
  if (!t) return '—'
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** Coach's day: who trains when, mark attendance, start each 1-hour session. */
export default async function CoachDayPage() {
  await requireCoach()

  const { day, rows } = await loadCoachDay()
  const today = rows.filter((r) => r.scheduled)
  const others = rows.filter((r) => !r.scheduled)
  const present = today.filter((r) => r.attendance === 'present' || r.attendance === 'late').length
  const dateLabel = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  const Card = ({ r }: { r: (typeof rows)[number] }) => {
    const here = r.attendance === 'present' || r.attendance === 'late'
    return (
      <div className="rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="font-display text-2xl font-black italic leading-none" style={{ color: 'var(--color-stat-blue)' }}>
              {fmtTime(r.slotTime)}
            </div>
            <div className="mt-1 text-lg font-bold">{r.name}</div>
            <div className="text-xs text-ui-fg-muted">{r.nextWorkout ? `Next: ${r.nextWorkout.title}` : 'No active plan'}</div>
          </div>
          {r.session?.completed && (
            <span className="rounded-full px-2 py-1 text-[11px] font-bold" style={{ background: '#1f2a10', color: '#c6f432' }}>
              ✓ Done
            </span>
          )}
        </div>
        <AttendanceButtons clientId={r.clientId} current={r.attendance} />
        {here && r.nextWorkout && !r.session?.completed && (
          <Link
            href={`/coach/session?client=${r.clientId}&workout=${r.nextWorkout.id}${r.session ? `&log=${r.session.id}` : ''}`}
            className="mt-3 block rounded-xl py-4 text-center text-base font-black uppercase tracking-wide text-[#0a0b0e]"
            style={{ background: 'var(--color-stat-blue)' }}
          >
            {r.session ? '▶ Resume session' : '▶ Start session'}
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-10 pt-5">
      <div className="mb-5 flex items-center justify-between">
        <Logo className="text-2xl" />
        <div className="flex items-center gap-4"><Link href="/coach/exercises" className="text-xs font-semibold" style={{ color: 'var(--color-stat-blue)' }}>Exercises</Link><Link href="/admin/collections/plans" className="text-xs text-ui-fg-muted">More ⋯</Link><Link href="/coach/profile" className="text-xs font-semibold" style={{ color: 'var(--color-stat-blue)' }}>My profile</Link></div>
      </div>
      <h1 className="font-display text-4xl font-black uppercase italic leading-none">Today</h1>
      <p className="mb-5 mt-1 text-sm text-ui-fg-muted">
        {dateLabel} · {today.length} sessions · {present} checked in
      </p>

      <div className="space-y-3">
        {today.length ? today.map((r) => <Card key={r.clientId} r={r} />) : (
          <p className="rounded-2xl border border-ui-border-base p-6 text-center text-sm text-ui-fg-muted">
            No one scheduled today. Set slots on each trainee in the console.
          </p>
        )}
      </div>

      {others.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-ui-fg-muted">Walk-ins / not scheduled today ({others.length})</summary>
          <div className="mt-3 space-y-3">{others.map((r) => <Card key={r.clientId} r={r} />)}</div>
        </details>
      )}
    </div>
  )
}
