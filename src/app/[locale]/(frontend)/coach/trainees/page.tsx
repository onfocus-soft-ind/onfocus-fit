import Link from 'next/link'
import { requireCoach } from '@/modules/coach-day/auth'
import { loadLeaderboard } from '@/modules/gamification/server'
import { coachingInsights, feeStatus } from '@/modules/gamification/insights'
import { Avatar } from '@/modules/profile/components'
import { MarkPaidButton } from '@/modules/coach-day/components/quick-actions'

export const dynamic = 'force-dynamic'

const tone = { ok: '#c6f432', soon: '#fbbf24', overdue: '#f87171', none: '#64748b' } as const
const age = (b?: string | null) => (b ? Math.floor((Date.now() - Date.parse(b)) / (365.25 * 86_400_000)) : null)

/** One simple card per trainee: who, when, fees, how they're doing, what to do. */
export default async function CoachTraineesPage() {
  const payload = await requireCoach()
  const [board, clients, paused] = await Promise.all([
    loadLeaderboard(),
    payload.find({ collection: 'clients', where: { status: { equals: 'active' } }, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'clients', where: { status: { equals: 'archived' } }, sort: 'name', depth: 0, pagination: false, overrideAccess: true }),
  ])
  const byId = new Map(clients.docs.map((c) => [c.id, c]))
  const overdue = board.filter((r) => feeStatus(r.nextDueDate).tone === 'overdue').length

  return (
    <div className="mx-auto max-w-xl px-4 pt-5">
      <h1 className="font-display text-4xl font-black uppercase italic leading-none">Trainees</h1>
      <p className="mb-5 mt-1 text-sm text-ui-fg-muted">
        {board.length} active{overdue ? ` · ${overdue} fee${overdue > 1 ? 's' : ''} overdue` : ''}
      </p>
      <div className="space-y-3">
        {board.map((r) => {
          const c = byId.get(r.clientId)
          const fee = feeStatus(r.nextDueDate)
          const days = r.lastWorkoutAt ? Math.floor((Date.now() - Date.parse(r.lastWorkoutAt)) / 86_400_000) : null
          const tip = coachingInsights(r.stats, days)[0]
          const a = age(c?.profile?.birthDate)
          return (
            <div key={r.clientId} className="rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Avatar src={c?.photo} name={r.name} size={44} />
                  <div>
                  <Link href={`/coach/trainees/${r.clientId}`} className="text-lg font-bold">{r.name} <span className="text-xs font-normal text-ui-fg-muted">✏️</span></Link>
                  <div className="text-xs text-ui-fg-muted">
                    {[c?.schedule?.slotTime && `🕕 ${c.schedule.slotTime}`, a && `${a} yrs`, c?.profile?.heightCm && `${c.profile.heightCm} cm`]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  </div>
                </div>
                <span className="rounded-full px-2 py-1 text-[11px] font-bold" style={{ color: tone[fee.tone], border: `1px solid ${tone[fee.tone]}` }}>
                  ₹ {fee.label}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-ui-bg-base py-2"><div className="text-lg font-bold">{r.stats.attendancePct}%</div><div className="text-[10px] text-ui-fg-muted">ATTENDANCE</div></div>
                <div className="rounded-xl bg-ui-bg-base py-2"><div className="text-lg font-bold">🔥 {r.stats.streak}</div><div className="text-[10px] text-ui-fg-muted">STREAK</div></div>
                <div className="rounded-xl bg-ui-bg-base py-2"><div className="text-lg font-bold">Lv {r.stats.level}</div><div className="text-[10px] text-ui-fg-muted">LEVEL</div></div>
              </div>
              <p className="mt-3 text-sm">💡 {tip}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm font-semibold">
                {c?.phone ? (
                  <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="rounded-xl border border-ui-border-base py-3">📞 Call</a>
                ) : <span className="rounded-xl border border-ui-border-base py-3 opacity-40">📞 Call</span>}
                <Link href={`/coach/trainees/${r.clientId}/plan`} className="rounded-xl border border-ui-border-base py-3">📋 Plan</Link>
                {fee.tone === 'ok' ? (
                  <Link href={`/coach/trainees/${r.clientId}`} className="rounded-xl border border-ui-border-base py-3">✏️ Edit</Link>
                ) : (
                  <MarkPaidButton clientId={r.clientId} />
                )}
              </div>
            </div>
          )
        })}
      </div>
      {paused.docs.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Paused</div>
          {paused.docs.map((p) => (
            <Link key={p.id} href={`/coach/trainees/${p.id}`} className="mb-2 block rounded-xl border border-ui-border-base px-4 py-3 text-sm text-ui-fg-subtle">{p.name} ✏️</Link>
          ))}
        </div>
      )}
      <Link href="/coach/trainees/new" className="mt-5 block rounded-2xl border border-dashed border-ui-border-base py-4 text-center text-sm font-semibold text-ui-fg-muted">
        + Add trainee
      </Link>
    </div>
  )
}
