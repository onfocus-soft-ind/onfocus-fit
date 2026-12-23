import 'server-only'

import type { Payload } from 'payload'

/**
 * Flat "days + exercises" view over Payload's plan → microcycle → workout → group → row tree,
 * so the coach never sees weeks, sections or groups.
 */
export type PlanRow = { rowId: number; exerciseId: number; name: string; group: string; timed: boolean; sets: number; reps: string; kg: number | null; sec: number | null }
export type PlanDay = { workoutId: number; title: string; rows: PlanRow[] }

const all = { depth: 0, pagination: false, overrideAccess: true } as const
const relId = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

async function activeMicrocycle(payload: Payload, clientId: number) {
  let plan = (await payload.find({ collection: 'plans', where: { and: [{ client: { equals: clientId } }, { status: { equals: 'active' } }] }, sort: '-createdAt', limit: 1, ...all })).docs[0]
  if (!plan) {
    plan = await payload.create({ collection: 'plans', data: { title: 'Training plan', client: clientId, status: 'active', startDate: new Date().toISOString() }, overrideAccess: true })
  }
  let micro = (await payload.find({ collection: 'microcycles', where: { plan: { equals: plan.id } }, sort: 'order', limit: 1, ...all })).docs[0]
  if (!micro) micro = await payload.create({ collection: 'microcycles', data: { title: 'Days', plan: plan.id, order: 1 }, overrideAccess: true })
  return micro
}

/** Hidden home for days that have history and so can't be deleted. */
async function retiredMicrocycle(payload: Payload, clientId: number) {
  let plan = (await payload.find({ collection: 'plans', where: { and: [{ client: { equals: clientId } }, { title: { equals: 'Old days' } }] }, limit: 1, ...all })).docs[0]
  if (!plan) plan = await payload.create({ collection: 'plans', data: { title: 'Old days', client: clientId, status: 'completed' }, overrideAccess: true })
  let micro = (await payload.find({ collection: 'microcycles', where: { plan: { equals: plan.id } }, limit: 1, ...all })).docs[0]
  if (!micro) micro = await payload.create({ collection: 'microcycles', data: { title: 'Old days', plan: plan.id, order: 1 }, overrideAccess: true })
  return micro
}

async function groupFor(payload: Payload, workoutId: number) {
  const g = (await payload.find({ collection: 'workout-groups', where: { workout: { equals: workoutId } }, sort: 'order', limit: 1, ...all })).docs[0]
  if (g) return g
  const w = await payload.findByID({ collection: 'workouts', id: workoutId, ...all })
  return payload.create({ collection: 'workout-groups', data: { workout: workoutId, sectionRowId: w.sections?.[0]?.id, order: 1, protocol: 'standard' }, overrideAccess: true })
}

export async function loadPlan(payload: Payload, clientId: number): Promise<PlanDay[]> {
  const micro = await activeMicrocycle(payload, clientId)
  const workouts = (await payload.find({ collection: 'workouts', where: { microcycle: { equals: micro.id } }, sort: 'order', ...all })).docs
  const days: PlanDay[] = []
  for (const w of workouts) {
    const groups = (await payload.find({ collection: 'workout-groups', where: { workout: { equals: w.id } }, ...all })).docs
    const rows = groups.length
      ? (await payload.find({ collection: 'workout-exercise-rows', where: { group: { in: groups.map((g) => g.id) } }, sort: 'order', depth: 1, pagination: false, overrideAccess: true })).docs
      : []
    days.push({
      workoutId: w.id,
      title: w.title,
      rows: rows.map((r) => {
        const ex = r.exercise as { id: number; name: string; muscleGroup?: string | null } | null
        return {
          rowId: r.id,
          exerciseId: ex?.id ?? 0,
          name: ex?.name ?? 'Exercise',
          group: ex?.muscleGroup ?? '',
          timed: r.targetType === 'duration',
          sets: Number(r.rounds) || 3,
          reps: r.reps ?? '10',
          kg: r.kg ? Number(r.kg) : null,
          sec: r.durationSec ?? null,
        }
      }),
    })
  }
  return days
}

export async function addDay(payload: Payload, clientId: number, title?: string) {
  const micro = await activeMicrocycle(payload, clientId)
  const n = (await payload.find({ collection: 'workouts', where: { microcycle: { equals: micro.id } }, ...all })).docs.length
  const w = await payload.create({ collection: 'workouts', data: { title: title || `Day ${String.fromCharCode(65 + n)}`, microcycle: micro.id, order: n + 1, sections: [{ title: 'Main' }] }, overrideAccess: true })
  await groupFor(payload, w.id)
  return w.id
}

export async function removeDay(payload: Payload, clientId: number, workoutId: number) {
  const logs = await payload.find({ collection: 'workout-logs', where: { workout: { equals: workoutId } }, limit: 1, ...all })
  if (logs.docs.length) {
    const retired = await retiredMicrocycle(payload, clientId)
    await payload.update({ collection: 'workouts', id: workoutId, data: { microcycle: retired.id }, overrideAccess: true })
    return
  }
  const groups = (await payload.find({ collection: 'workout-groups', where: { workout: { equals: workoutId } }, ...all })).docs
  for (const g of groups) {
    const rows = (await payload.find({ collection: 'workout-exercise-rows', where: { group: { equals: g.id } }, ...all })).docs
    for (const r of rows) await removeRow(payload, clientId, r.id)
  }
  await payload.delete({ collection: 'workout-groups', where: { workout: { equals: workoutId } }, overrideAccess: true })
  await payload.delete({ collection: 'workouts', id: workoutId, overrideAccess: true })
}

export async function addExercise(payload: Payload, workoutId: number, exerciseId: number) {
  const g = await groupFor(payload, workoutId)
  const ex = await payload.findByID({ collection: 'exercises', id: exerciseId, ...all })
  const n = (await payload.find({ collection: 'workout-exercise-rows', where: { group: { equals: g.id } }, ...all })).docs.length
  const timed = ex.trackingType === 'cardio' || /plank|hold/i.test(ex.name)
  await payload.create({
    collection: 'workout-exercise-rows',
    data: {
      group: g.id,
      order: n + 1,
      exercise: exerciseId,
      targetType: timed ? 'duration' : 'repetitions',
      rounds: timed && ex.trackingType === 'cardio' ? '1' : '3',
      ...(timed ? { durationSec: ex.trackingType === 'cardio' ? 600 : 45 } : { reps: '10' }),
      rest: '90',
    },
    overrideAccess: true,
  })
}

export async function updateRow(payload: Payload, rowId: number, v: { sets?: number; reps?: string; kg?: number | null; sec?: number | null }) {
  await payload.update({
    collection: 'workout-exercise-rows',
    id: rowId,
    data: {
      ...(v.sets != null ? { rounds: String(Math.max(1, v.sets)) } : {}),
      ...(v.reps != null ? { reps: v.reps } : {}),
      ...(v.kg !== undefined ? { kg: v.kg ? String(v.kg) : null } : {}),
      ...(v.sec !== undefined ? { durationSec: v.sec } : {}),
    },
    overrideAccess: true,
  })
}

export async function moveRow(payload: Payload, rowId: number, dir: -1 | 1) {
  const row = await payload.findByID({ collection: 'workout-exercise-rows', id: rowId, ...all })
  const rows = (await payload.find({ collection: 'workout-exercise-rows', where: { group: { equals: relId(row.group) } }, sort: 'order', ...all })).docs
  const i = rows.findIndex((r) => r.id === rowId)
  const j = i + dir
  if (j < 0 || j >= rows.length) return
  const order = [...rows]
  ;[order[i], order[j]] = [order[j], order[i]]
  for (const [k, r] of order.entries()) await payload.update({ collection: 'workout-exercise-rows', id: r.id, data: { order: k + 1 }, overrideAccess: true })
}

/** Replace this trainee's days with a copy of another trainee's days. */
export async function copyPlan(payload: Payload, fromClientId: number, toClientId: number) {
  const source = await loadPlan(payload, fromClientId)
  for (const d of await loadPlan(payload, toClientId)) await removeDay(payload, toClientId, d.workoutId)
  for (const d of source) {
    const w = await addDay(payload, toClientId, d.title)
    const g = await groupFor(payload, w)
    for (const [k, r] of d.rows.entries()) {
      await payload.create({
        collection: 'workout-exercise-rows',
        data: {
          group: g.id,
          order: k + 1,
          exercise: r.exerciseId,
          targetType: r.timed ? 'duration' : 'repetitions',
          rounds: String(r.sets),
          ...(r.timed ? { durationSec: r.sec ?? 45 } : { reps: r.reps, kg: r.kg ? String(r.kg) : undefined }),
          rest: '90',
        },
        overrideAccess: true,
      })
    }
  }
}

/** Remove an exercise from a day; if it has logged sets, park it in a hidden day so history stays. */
export async function removeRow(payload: Payload, clientId: number, rowId: number) {
  const sets = await payload.find({ collection: 'set-logs', where: { exerciseRow: { equals: rowId } }, limit: 1, ...all })
  if (!sets.docs.length) {
    await payload.delete({ collection: 'workout-exercise-rows', id: rowId, overrideAccess: true })
    return
  }
  const retired = await retiredMicrocycle(payload, clientId)
  let w = (await payload.find({ collection: 'workouts', where: { and: [{ microcycle: { equals: retired.id } }, { title: { equals: 'Removed exercises' } }] }, limit: 1, ...all })).docs[0]
  if (!w) w = await payload.create({ collection: 'workouts', data: { title: 'Removed exercises', microcycle: retired.id, order: 99, sections: [{ title: 'Main' }] }, overrideAccess: true })
  const g = await groupFor(payload, w.id)
  await payload.update({ collection: 'workout-exercise-rows', id: rowId, data: { group: g.id }, overrideAccess: true })
}
