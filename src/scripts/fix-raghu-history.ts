/**
 * Demo data fix: coaching is Mon–Fri. Raghu (trainee@onfocusfit.app) joined 19 Nov 2026 and
 * attended every weekday since, except 16 Dec. Rebuilds his past sessions to match; keeps today's.
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config.js'

const EMAIL = 'trainee@onfocusfit.app'
const JOINED = '2026-11-19'
const MISSED = new Set(['2026-12-16'])
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)
const id = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

async function run() {
  const payload = await getPayload({ config })
  const all = { depth: 0, pagination: false, overrideAccess: true } as const
  const today = istDay(new Date())

  // Everyone trains Mon–Fri.
  for (const c of (await payload.find({ collection: 'clients', ...all })).docs) {
    if (!c.schedule?.slotTime) continue
    await payload.update({ collection: 'clients', id: c.id, data: { schedule: { ...c.schedule, days: ['1', '2', '3', '4', '5'] } }, overrideAccess: true })
  }

  const me = (await payload.find({ collection: 'clients', where: { email: { equals: EMAIL } }, ...all })).docs[0]
  if (!me) throw new Error('Raghu not found')
  const slot = me.schedule?.slotTime ?? '06:00'

  // Remove past sessions (keep anything from today) and pre-join diary/measurements.
  const logs = (await payload.find({ collection: 'workout-logs', where: { client: { equals: me.id } }, ...all })).docs
  for (const l of logs) {
    if (istDay(new Date(l.startedAt ?? l.createdAt)) >= today) continue
    await payload.delete({ collection: 'set-logs', where: { session: { equals: l.id } }, overrideAccess: true })
    await payload.delete({ collection: 'workout-logs', id: l.id, overrideAccess: true })
  }
  await payload.delete({ collection: 'attendance', where: { and: [{ client: { equals: me.id } }, { day: { less_than: today } }] }, overrideAccess: true })
  await payload.delete({ collection: 'diary-entries', where: { and: [{ client: { equals: me.id } }, { entryDate: { less_than: `${JOINED}T00:00:00+05:30` } }] }, overrideAccess: true })
  await payload.delete({ collection: 'body-measurements', where: { and: [{ client: { equals: me.id } }, { measuredAt: { less_than: `${JOINED}T00:00:00+05:30` } }] }, overrideAccess: true })

  // His plan's workouts and their exercise rows.
  const plan = (await payload.find({ collection: 'plans', where: { client: { equals: me.id } }, sort: '-createdAt', ...all })).docs[0]
  await payload.update({ collection: 'plans', id: plan.id, data: { startDate: `${JOINED}T00:00:00.000Z` }, overrideAccess: true })
  const micros = (await payload.find({ collection: 'microcycles', where: { plan: { equals: plan.id } }, ...all })).docs
  const workouts = (await payload.find({ collection: 'workouts', where: { microcycle: { in: micros.map((m) => m.id) } }, sort: 'order', ...all })).docs
  const plans = []
  for (const w of workouts) {
    const groups = (await payload.find({ collection: 'workout-groups', where: { workout: { equals: w.id } }, ...all })).docs
    const rows = (await payload.find({ collection: 'workout-exercise-rows', where: { group: { in: groups.map((g) => g.id) } }, sort: 'order', depth: 1, pagination: false, overrideAccess: true })).docs
    plans.push({ w, rows })
  }

  // One session per weekday from joining to yesterday, except missed days. Progressive overload weekly.
  let n = 0
  let made = 0
  let last: string | undefined
  for (let d = new Date(`${JOINED}T12:00:00Z`); istDay(d) < today; d = new Date(d.getTime() + 86_400_000)) {
    const day = d.toISOString().slice(0, 10)
    const wd = d.getUTCDay()
    if (wd === 0 || wd === 6) continue
    if (MISSED.has(day)) {
      await payload.create({ collection: 'attendance', data: { client: me.id, day, status: 'absent', markedAt: `${day}T${slot}:00+05:30` }, overrideAccess: true })
      continue
    }
    const { w, rows } = plans[n++ % plans.length]
    const start = new Date(`${day}T${slot}:00+05:30`)
    const end = new Date(start.getTime() + 55 * 60_000)
    const week = Math.floor((Date.parse(day) - Date.parse(JOINED)) / (7 * 86_400_000))
    const log = await payload.create({
      collection: 'workout-logs',
      data: { workout: w.id, client: me.id, title: `${w.title} — ${start.toLocaleDateString('en-GB')}`, startedAt: start.toISOString(), finishedAt: end.toISOString(), completedAt: end.toISOString() },
      overrideAccess: true,
    })
    for (const r of rows) {
      const ex = r.exercise as { id: number; name: string }
      const timed = r.targetType === 'duration'
      const sets = Number(r.rounds) || 3
      for (let s = 1; s <= sets; s++) {
        await payload.create({
          collection: 'set-logs',
          data: {
            session: log.id,
            client: me.id,
            exercise: ex.id,
            exerciseName: ex.name,
            exerciseRow: r.id,
            setNumber: s,
            setType: 'normal',
            ...(timed
              ? { durationSec: (r.durationSec ?? 45) + week * 5, isBodyweight: true }
              : { weightLeft: Number(r.kg || 0) + week * 2.5, repsLeft: String(10 - s + ((n + s) % 2)) }),
            rir: '2',
            completedAt: end.toISOString(),
          },
          overrideAccess: true,
        })
      }
    }
    made++
    last = end.toISOString()
  }
  const keepLast = me.lastWorkoutAt && me.lastWorkoutAt > (last ?? '') ? me.lastWorkoutAt : last
  await payload.update({ collection: 'clients', id: me.id, data: { onboardedAt: `${JOINED}T00:30:00.000Z`, lastWorkoutAt: keepLast }, overrideAccess: true })
  console.log(`Raghu: ${made} sessions rebuilt since ${JOINED}, 1 absence (16 Dec). Schedules set to Mon–Fri.`)
  process.exit(0)
}
run().catch((e) => { console.error(e); process.exit(1) })
