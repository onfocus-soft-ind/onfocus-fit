import 'server-only'

import { fmtDuration } from '@/modules/coach-day/format'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'

const TZ = 'Asia/Kolkata'
const relId = (v: number | { id: number } | null | undefined): number | null =>
  v && typeof v === 'object' ? v.id : (v ?? null)

/** Today's date and weekday in the gym's timezone (IST). */
export function gymToday(now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now) // YYYY-MM-DD
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
  return { day, weekday }
}

export type SlotRow = {
  clientId: number
  name: string
  slotTime: string | null
  scheduled: boolean
  attendance: 'present' | 'late' | 'absent' | null
  nextWorkout: { id: number; title: string } | null
  session: { id: number; completed: boolean } | null
}

/** The workout after the last completed one in the trainee's active plan (wraps around). */
export async function nextWorkoutFor(payload: Payload, clientId: number) {
  const plans = await payload.find({
    collection: 'plans',
    where: { and: [{ client: { equals: clientId } }, { status: { equals: 'active' } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const plan = plans.docs[0]
  if (!plan) return null
  const micros = await payload.find({
    collection: 'microcycles',
    where: { plan: { equals: plan.id } },
    sort: 'order',
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const workouts = await payload.find({
    collection: 'workouts',
    where: { microcycle: { in: micros.docs.map((m) => m.id) } },
    sort: 'order',
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  if (!workouts.docs.length) return null
  const last = await payload.find({
    collection: 'workout-logs',
    where: { and: [{ client: { equals: clientId } }, { completedAt: { exists: true } }] },
    sort: '-completedAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const lastId = relId(last.docs[0]?.workout)
  const idx = workouts.docs.findIndex((w) => w.id === lastId)
  const next = workouts.docs[(idx + 1) % workouts.docs.length]
  return { id: next.id, title: next.title }
}

export async function loadCoachDay(): Promise<{ day: string; rows: SlotRow[] }> {
  const payload = await getPayload({ config: await config })
  const { day, weekday } = gymToday()
  const all = { depth: 0, pagination: false, overrideAccess: true } as const

  const [clients, attendance, sessions] = await Promise.all([
    payload.find({ collection: 'clients', where: { status: { equals: 'active' } }, ...all }),
    payload.find({ collection: 'attendance', where: { day: { equals: day } }, ...all }),
    payload.find({
      collection: 'workout-logs',
      where: { startedAt: { greater_than_equal: new Date(`${day}T00:00:00+05:30`).toISOString() } },
      sort: '-startedAt',
      ...all,
    }),
  ])

  const rows = await Promise.all(
    clients.docs.map(async (c): Promise<SlotRow> => {
      const session = sessions.docs.find((s) => relId(s.client) === c.id)
      return {
        clientId: c.id,
        name: c.name || c.email,
        slotTime: c.schedule?.slotTime || null,
        scheduled: (c.schedule?.days ?? []).includes(String(weekday) as never),
        attendance: (attendance.docs.find((a) => relId(a.client) === c.id)?.status as SlotRow['attendance']) ?? null,
        nextWorkout: await nextWorkoutFor(payload, c.id),
        session: session ? { id: session.id, completed: Boolean(session.completedAt) } : null,
      }
    }),
  )
  rows.sort((a, b) => Number(b.scheduled) - Number(a.scheduled) || (a.slotTime ?? '99').localeCompare(b.slotTime ?? '99'))
  return { day, rows }
}

/** Everything the session screen needs: rows of the workout, with last-time values. */
export async function loadSessionPlan(clientId: number, workoutId: number, currentLogId: number | null = null) {
  const payload = await getPayload({ config: await config })
  const all = { depth: 0, pagination: false, overrideAccess: true } as const
  const [client, workout, groups] = await Promise.all([
    payload.findByID({ collection: 'clients', id: clientId, depth: 0, overrideAccess: true }),
    payload.findByID({ collection: 'workouts', id: workoutId, depth: 0, overrideAccess: true }),
    payload.find({ collection: 'workout-groups', where: { workout: { equals: workoutId } }, sort: 'order', ...all }),
  ])
  const rows = await payload.find({
    collection: 'workout-exercise-rows',
    where: { group: { in: groups.docs.map((g) => g.id) } },
    sort: 'order',
    depth: 1,
    pagination: false,
    overrideAccess: true,
  })
  const exercises = await Promise.all(
    rows.docs.map(async (row) => {
      const ex = typeof row.exercise === 'object' ? row.exercise : null
      const last = ex
        ? await payload.find({
            collection: 'set-logs',
            where: {
              and: [
                { client: { equals: clientId } },
                { exercise: { equals: ex.id } },
                ...(currentLogId ? [{ session: { not_equals: currentLogId } }] : []),
              ],
            },
            sort: '-completedAt',
            limit: 1,
            depth: 0,
            overrideAccess: true,
          })
        : null
      const prev = last?.docs[0]
      // Every set of that exercise from the most recent session, for comparison.
      const lastSets = prev
        ? (
            await payload.find({
              collection: 'set-logs',
              where: { and: [{ session: { equals: relId(prev.session) } }, { exercise: { equals: ex!.id } }] },
              sort: 'setNumber',
              ...all,
            })
          ).docs.map((d) =>
            d.isBodyweight || d.weightLeft == null
              ? d.durationSec
                ? fmtDuration(d.durationSec)
                : `BW × ${d.repsLeft ?? '–'}`
              : `${d.weightLeft}×${d.repsLeft ?? '–'}`,
          )
        : []
      const lastDate = prev?.completedAt
        ? new Date(prev.completedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
        : null
      return {
        rowId: row.id,
        exerciseId: ex?.id ?? null,
        name: ex?.name ?? row.note ?? 'Exercise',
        timed: row.targetType === 'duration',
        sets: Math.max(1, Number.parseInt(row.rounds ?? '3', 10) || 3),
        targetReps: row.reps ?? null,
        targetKg: row.kg ?? null,
        targetSec: row.durationSec ?? null,
        lastKg: prev?.weightLeft ?? null,
        lastReps: prev?.repsLeft ?? null,
        lastSets,
        lastDate,
      }
    }),
  )
  return { clientName: client.name || client.email, workoutTitle: workout.title, exercises }
}
