import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LogoutButton } from '@/components/common/logout-button'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { resolveHistoryViewer } from '@/modules/training/logs/server'
import { loadCoachMessages, loadLeaderboard } from '@/modules/gamification/server'
import { coachingInsights, feeStatus } from '@/modules/gamification/insights'
import { EnablePush } from '@/modules/notifications/enable-push'
import { XP_RULES, type PlayerStats } from '@/modules/gamification/score'

export const dynamic = 'force-dynamic'

const card = 'rounded-2xl border border-ui-border-base bg-ui-bg-component p-4'
const accent = { color: 'var(--color-stat-blue)' }

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className={card}>
      <div className="text-xs uppercase tracking-wide text-ui-fg-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-ui-fg-muted">{sub}</div>}
    </div>
  )
}

function PlayerCard({ stats }: { stats: PlayerStats }) {
  const pct = Math.round((stats.xpIntoLevel / stats.xpForNextLevel) * 100)
  return (
    <>
      <div className={card}>
        <div className="flex items-baseline justify-between">
          <div className="text-lg font-bold">Level {stats.level}</div>
          <div className="text-sm font-semibold" style={accent}>{stats.xp} XP</div>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-ui-bg-base">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--color-stat-blue)' }} />
        </div>
        <div className="mt-1 text-xs text-ui-fg-muted">
          {stats.xpForNextLevel - stats.xpIntoLevel} XP to level {stats.level + 1}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat label="🔥 Streak" value={`${stats.streak} days`} sub={`Best ${stats.bestStreak}`} />
        <Stat label="📅 Attendance" value={`${stats.attendancePct}%`} sub={`${stats.sessionsInWindow}/${stats.expectedInWindow} sessions · 4 wks`} />
        <Stat label="🏋️ Workouts" value={stats.workouts} />
        <Stat label="🥗 Meals logged" value={stats.meals} />
      </div>
      <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-ui-fg-muted">Badges</h2>
      <div className="grid grid-cols-4 gap-2">
        {stats.badges.map((b) => (
          <div key={b.id} title={b.hint} className={`${card} p-2 text-center ${b.earned ? '' : 'opacity-35 grayscale'}`}>
            <div className="text-2xl">{b.emoji}</div>
            <div className="mt-1 text-[11px] font-medium leading-tight">{b.label}</div>
          </div>
        ))}
      </div>
    </>
  )
}

export default async function RewardsPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { client } = await searchParams
  const viewer = await resolveHistoryViewer(client)
  if (!viewer) redirect('/login')

  const board = await loadLeaderboard()
  const me = viewer.clientId === null ? null : board.find((r) => r.clientId === viewer.clientId)
  const isCoach = viewer.kind === 'coach'
  const messages = me && !isCoach ? await loadCoachMessages(me.clientId) : []
  const daysSince = (iso: string | null) =>
    iso ? Math.floor((Date.now() - Date.parse(iso)) / 86_400_000) : null
  const toneColor = { ok: '#c6f432', soon: '#fbbf24', overdue: '#f87171', none: '#64748b' } as const

  return (
    <PageContainer>
      <div className="pb-24">
        <PageHeader
          className="mb-4 sm:mb-7"
          title={isCoach && !me ? 'Team' : 'Rewards'}
          subtitle={isCoach && !me ? 'Attendance and XP across all trainees' : 'Train, log, level up'}
          right={viewer.kind === 'client' ? <LogoutButton /> : undefined}
        />

        {me && !isCoach && (
          <div className="mb-4 space-y-3">
            {messages.length > 0 && (
              <div className={card}>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">From your coach</div>
                {messages.slice(0, 3).map((m) => (
                  <p key={m.id} className="mb-2 text-sm last:mb-0">
                    {m.kind === 'guidance' ? '🧭' : m.kind === 'reminder' ? '⏰' : '💪'} {m.text}
                  </p>
                ))}
              </div>
            )}
            <EnablePush />
          </div>
        )}

        {me && isCoach && (
          <div className="mb-4 space-y-3">
            <div className={card}>
              <div className="flex items-center justify-between">
                <div className="text-lg font-bold">{me.name}</div>
                <span className="text-xs font-semibold" style={{ color: toneColor[feeStatus(me.nextDueDate).tone] }}>
                  ₹ {feeStatus(me.nextDueDate).label}
                </span>
              </div>
              {me.phone && <div className="text-xs text-ui-fg-muted">{me.phone}</div>}
              <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-ui-fg-muted">Coaching insights</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm">
                {coachingInsights(me.stats, daysSince(me.lastWorkoutAt)).map((line) => <li key={line}>{line}</li>)}
              </ul>
              {me.notes && <p className="mt-3 text-xs text-ui-fg-muted">📝 {me.notes}</p>}
              <div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs font-semibold">
                <a href={`/admin/collections/coach-messages/create?client=${me.clientId}`} className="rounded-xl py-2 text-[#0a0b0e]" style={{ background: 'var(--color-stat-blue)' }}>Send message</a>
                <a href={`/admin/collections/clients/${me.clientId}`} className="rounded-xl border border-ui-border-base py-2">Edit profile & fees</a>
                <a href={`/progress?client=${me.clientId}`} className="rounded-xl border border-ui-border-base py-2">Strength progress</a>
                <a href={`/history?client=${me.clientId}`} className="rounded-xl border border-ui-border-base py-2">Workout history</a>
              </div>
            </div>
          </div>
        )}

        {me && <PlayerCard stats={me.stats} />}

        <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-ui-fg-muted">Leaderboard</h2>
        <div className={`${card} divide-y divide-ui-border-base p-0`}>
          {board.map((row, i) => {
            const inner = (
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="w-6 text-center font-bold">{['🥇', '🥈', '🥉'][i] ?? i + 1}</div>
                <div className="flex-1">
                  <div className="font-medium">{isCoach ? row.name : row.name.split(' ')[0]}{row.clientId === viewer.clientId && ' (you)'}</div>
                  <div className="text-xs text-ui-fg-muted">
                    Lv {row.stats.level} · 🔥 {row.stats.streak} · 📅 {row.stats.attendancePct}%
                    {isCoach && (
                      <span style={{ color: toneColor[feeStatus(row.nextDueDate).tone] }}> · ₹ {feeStatus(row.nextDueDate).label}</span>
                    )}
                  </div>
                </div>
                <div className="font-semibold" style={accent}>{row.stats.xp} XP</div>
              </div>
            )
            return isCoach ? (
              <Link key={row.clientId} href={`/rewards?client=${row.clientId}`} className="block">{inner}</Link>
            ) : (
              <div key={row.clientId}>{inner}</div>
            )
          })}
          {board.length === 0 && <div className="p-4 text-sm text-ui-fg-muted">No trainees yet.</div>}
        </div>

        <p className="mt-4 text-xs text-ui-fg-muted">
          XP: workout +{XP_RULES.workout} · set +{XP_RULES.set} · meal +{XP_RULES.meal} · check-in +{XP_RULES.measurement} · best-streak day +{XP_RULES.streakDay}
        </p>
        {isCoach && (
          <Link href="/admin" className="mt-4 block text-sm font-semibold" style={accent}>← Coach admin</Link>
        )}
      </div>
    </PageContainer>
  )
}
