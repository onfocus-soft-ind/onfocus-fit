import type { PlayerStats } from './score'

export type FeeStatus = { label: string; tone: 'ok' | 'soon' | 'overdue' | 'none'; daysLeft: number | null }

export function feeStatus(nextDueDate: string | null | undefined, today = new Date()): FeeStatus {
  if (!nextDueDate) return { label: 'No fee set', tone: 'none', daysLeft: null }
  const days = Math.ceil((Date.parse(nextDueDate) - today.getTime()) / 86_400_000)
  if (days < 0) return { label: `Overdue ${-days}d`, tone: 'overdue', daysLeft: days }
  if (days <= 5) return { label: days === 0 ? 'Due today' : `Due in ${days}d`, tone: 'soon', daysLeft: days }
  return { label: `Paid · due in ${days}d`, tone: 'ok', daysLeft: days }
}

/** Plain-language coaching cues for the trainer, derived from the stats. */
export function coachingInsights(s: PlayerStats, daysSinceWorkout: number | null): string[] {
  const out: string[] = []
  if (daysSinceWorkout !== null && daysSinceWorkout >= 4)
    out.push(`No workout in ${daysSinceWorkout} days — send a check-in message.`)
  if (s.attendancePct < 60) out.push(`Attendance ${s.attendancePct}% — consider fewer, shorter sessions to rebuild the habit.`)
  else if (s.attendancePct >= 90) out.push(`Attendance ${s.attendancePct}% — ready for progressive overload; add load or a set.`)
  if (s.meals < 10) out.push('Diet logging is low — ask for at least one meal photo or entry a day.')
  if (s.streak >= 7) out.push(`On a ${s.streak}-day streak — praise it publicly to keep momentum.`)
  if (s.streak === 0 && s.bestStreak >= 3) out.push(`Streak broken (best ${s.bestStreak}) — a quick motivation nudge helps.`)
  if (!out.length) out.push('Steady progress — keep the current plan and review in a week.')
  return out
}
