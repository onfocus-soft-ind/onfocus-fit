import 'server-only'

import { getPayload } from 'payload'

import config from '@/payload.config'
import { scorePlayer, type PlayerStats } from './score'

export type LeaderboardRow = {
  clientId: number
  name: string
  stats: PlayerStats
  nextDueDate: string | null
  monthlyFee: number | null
  lastWorkoutAt: string | null
  notes: string | null
  phone: string | null
}

const relId = (value: number | { id: number } | null | undefined): number | null =>
  value && typeof value === 'object' ? value.id : (value ?? null)

const isoDay = (value: string | null | undefined) => (value ? value.slice(0, 10) : null)

/** Scores every active client. Server-only, overrideAccess: callers must check the viewer first. */
export async function loadLeaderboard(): Promise<LeaderboardRow[]> {
  const payload = await getPayload({ config: await config })
  const all = { depth: 0, pagination: false, overrideAccess: true } as const

  const [clients, sessions, sets, diary, measurements] = await Promise.all([
    payload.find({ collection: 'clients', where: { status: { equals: 'active' } }, ...all }),
    payload.find({ collection: 'workout-logs', where: { completedAt: { exists: true } }, ...all }),
    payload.find({ collection: 'set-logs', select: { client: true }, ...all }),
    payload.find({ collection: 'diary-entries', where: { kind: { equals: 'meal' } }, ...all }),
    payload.find({ collection: 'body-measurements', select: { client: true }, ...all }),
  ])

  const today = new Date().toISOString().slice(0, 10)
  const rows = clients.docs.map((client) => {
    const mine = <T extends { client?: number | { id: number } | null }>(docs: T[]) =>
      docs.filter((doc) => relId(doc.client) === client.id)
    return {
      clientId: client.id,
      name: client.name || client.email.split('@')[0],
      nextDueDate: client.fees?.nextDueDate ?? null,
      monthlyFee: client.fees?.monthlyFee ?? null,
      lastWorkoutAt: client.lastWorkoutAt ?? null,
      notes: client.notes ?? null,
      phone: client.phone ?? null,
      stats: scorePlayer({
        workoutDays: mine(sessions.docs).map((s) => isoDay(s.completedAt)!).filter(Boolean),
        setCount: mine(sets.docs).length,
        mealDays: mine(diary.docs).map((d) => isoDay(d.entryDate)!).filter(Boolean),
        measurementCount: mine(measurements.docs).length,
        today,
      }),
    }
  })
  return rows.sort((a, b) => b.stats.xp - a.stats.xp)
}

/** Recent coach messages visible to one trainee (direct + broadcasts). */
export async function loadCoachMessages(clientId: number, limit = 5) {
  const payload = await getPayload({ config: await config })
  const res = await payload.find({
    collection: 'coach-messages',
    where: { or: [{ client: { equals: clientId } }, { client: { exists: false } }] },
    sort: '-createdAt',
    limit,
    depth: 0,
    overrideAccess: true,
  })
  return res.docs
}
