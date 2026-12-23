import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers.js'
import config from '@/payload.config'
import { loadTrainingPlans } from '@/modules/training/plans/server'
import { loadCoachMessages, loadLeaderboard } from '@/modules/gamification/server'
import { attendanceCalendar, coachCard, lastSession, nextSession } from '@/modules/gamification/trainee'
import { Avatar } from '@/modules/profile/components'
import { EnablePush } from '@/modules/notifications/enable-push'

export const dynamic = 'force-dynamic'

/** Trainee home: one glance — next session, attendance, streak, last workout, coach's word. */
export default async function HomePage() {
  const payload = await getPayload({ config: await config })
  const { user: who } = await payload.auth({ headers: await getHeaders() })
  if (who?.collection === 'users') redirect('/coach')
  const result = await loadTrainingPlans()
  if (!result.user) redirect('/login')
  if (!result.user.onboardedAt) redirect('/onboarding')

  const me = result.user as typeof result.user & { schedule?: { slotTime?: string | null; days?: string[] | null } }
  const clientId = Number(me.id)
  const [board, messages, cal, last, coach, fresh] = await Promise.all([
    loadLeaderboard(),
    loadCoachMessages(clientId, 1),
    attendanceCalendar(clientId, me.schedule?.days, 6),
    lastSession(clientId),
    coachCard(),
    payload.findByID({ collection: 'clients', id: clientId, depth: 0, overrideAccess: true }),
  ])
  const row = board.find((r) => r.clientId === clientId)
  const rank = board.findIndex((r) => r.clientId === clientId) + 1
  const s = row?.stats
  const next = nextSession(me.schedule?.slotTime, me.schedule?.days)
  const msg = messages[0]
  const first = (me.name || '').split(' ')[0] || 'there'

  return (
    <div className="mx-auto max-w-xl">
      <div
        className="relative h-44 bg-cover bg-center"
        style={{ backgroundImage: 'linear-gradient(180deg, rgba(10,11,14,.2), #0a0b0e), url(https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&q=70)' }}
      >
        <Link href="/profile" className="absolute right-4 top-4 rounded-full ring-2 ring-white/30">
          <Avatar src={fresh.photo} name={fresh.name} size={40} />
        </Link>
        <div className="absolute inset-x-4 bottom-3">
          <div className="text-sm text-white/70">Hi {first} 👋</div>
          <div className="font-display text-3xl font-black uppercase italic leading-none">
            {next ? <>Next: <span style={{ color: 'var(--color-stat-blue)' }}>{next}</span></> : 'Forge your day'}
          </div>
        </div>
      </div>

      <div className="space-y-3 px-4 pt-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat big={`${cal.attended}/${cal.planned || '–'}`} small="THIS MONTH" />
          <Stat big={`🔥 ${s?.streak ?? 0}`} small="DAY STREAK" />
          <Stat big={`${s?.attendancePct ?? 0}%`} small="ATTENDANCE" />
        </div>

        {coach && (
          <div className="rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
            <div className="flex items-center gap-3">
              <Avatar src={coach.photo} name={coach.name} size={52} />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Your coach</div>
                <div className="font-semibold">{coach.name}</div>
                {coach.title && <div className="text-xs text-ui-fg-muted">{coach.title}</div>}
              </div>
              {coach.phone && (
                <a href={`https://wa.me/${coach.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`} className="rounded-xl border border-ui-border-base px-3 py-2 text-sm font-semibold">💬 Chat</a>
              )}
            </div>
            {coach.bio && <p className="mt-3 text-sm text-ui-fg-subtle">{coach.bio}</p>}
            {msg && (
              <div className="mt-3 rounded-xl p-3" style={{ background: 'rgba(198,244,50,.08)' }}>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-stat-blue)' }}>Latest message</div>
                <p className="text-sm">{msg.text}</p>
              </div>
            )}
          </div>
        )}

        {!coach && msg && (
          <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--color-stat-blue)' }}>
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-stat-blue)' }}>From your coach</div>
            <p className="text-base">{msg.text}</p>
          </div>
        )}

        <div className="rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
          <div className="mb-2 flex items-baseline justify-between">
            <div className="text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Last session</div>
            {last && <div className="text-xs text-ui-fg-muted">{last.date}</div>}
          </div>
          {last ? (
            <>
              <div className="mb-2 font-semibold">{last.title}</div>
              <div className="space-y-1.5">
                {last.exercises.map((e) => (
                  <div key={e.name} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ui-fg-subtle">{e.name}</span>
                    <span className="shrink-0 font-mono text-xs">{e.values.join(' · ')}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-ui-fg-muted">Your first session will show here.</p>
          )}
        </div>

        {s && (
          <Link href="/rewards" className="flex items-center justify-between rounded-2xl border border-ui-border-base bg-ui-bg-component px-4 py-3">
            <span className="text-sm"><b>Lv {s.level}</b> · {s.badges.filter((b) => b.earned).map((b) => b.emoji).join(' ') || 'No badges yet'}</span>
            <span className="text-xs text-ui-fg-muted">#{rank} in team →</span>
          </Link>
        )}

        <EnablePush />

        <Link href="/train" className="block py-2 text-center text-xs text-ui-fg-muted">Training on your own today? Open your plan →</Link>
      </div>
    </div>
  )
}

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <div className="rounded-2xl border border-ui-border-base bg-ui-bg-component py-3">
      <div className="text-xl font-bold">{big}</div>
      <div className="text-[10px] tracking-wide text-ui-fg-muted">{small}</div>
    </div>
  )
}
