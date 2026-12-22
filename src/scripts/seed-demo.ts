/**
 * Demo data for OnFocus Fit: one coach, four trainees, a 3-day plan each,
 * ~4 weeks of completed workouts, meals and check-ins so XP, streaks,
 * badges, attendance and progress charts are already populated.
 *
 * Idempotent-ish: exits early if the demo coach already exists.
 * Logins use DEMO_PASSWORD from the environment.
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config.js'

const PASSWORD = process.env.DEMO_PASSWORD
if (!PASSWORD) throw new Error('Set DEMO_PASSWORD (see DEMO.md) before seeding.')
const COACH = 'coach@onfocusfit.app'
const TRAINEES = [
  // consistency: chance of doing each scheduled session; strength: starting kg multiplier
  { name: 'Trainee Demo', email: 'trainee@onfocusfit.app', slot: '06:00', gender: 'male', birthDate: '1996-04-12', heightCm: 175, consistency: 0.95, strength: 1, goal: 'build_muscle' },
  { name: 'Priya Sharma', email: 'priya@onfocusfit.app', slot: '07:00', gender: 'female', birthDate: '1994-09-03', heightCm: 162, consistency: 0.85, strength: 0.7, goal: 'fat_loss' },
  { name: 'Arjun Reddy', email: 'arjun@onfocusfit.app', slot: '08:00', gender: 'male', birthDate: '1991-01-27', heightCm: 180, consistency: 0.7, strength: 1.2, goal: 'gain_strength' },
  { name: 'Kavya Nair', email: 'kavya@onfocusfit.app', slot: '18:00', gender: 'female', birthDate: '1999-11-18', heightCm: 158, consistency: 0.5, strength: 0.6, goal: 'fat_loss' },
] as const

const EXERCISES = [
  { name: 'Barbell Back Squat', muscleGroup: 'Legs', equipment: 'Barbell', kg: 60 },
  { name: 'Bench Press', muscleGroup: 'Chest', equipment: 'Barbell', kg: 50 },
  { name: 'Bent-over Row', muscleGroup: 'Back', equipment: 'Barbell', kg: 45 },
  { name: 'Romanian Deadlift', muscleGroup: 'Hamstrings', equipment: 'Barbell', kg: 60 },
  { name: 'Overhead Press', muscleGroup: 'Shoulders', equipment: 'Barbell', kg: 30 },
  { name: 'Lat Pulldown', muscleGroup: 'Back', equipment: 'Cable', kg: 45 },
  { name: 'Walking Lunge', muscleGroup: 'Legs', equipment: 'Dumbbell', kg: 12 },
  { name: 'Plank', muscleGroup: 'Core', equipment: 'Bodyweight', kg: 0 },
]
const DAYS = [
  { title: 'Day A — Lower', ex: [0, 3, 6, 7] },
  { title: 'Day B — Push', ex: [1, 4, 7] },
  { title: 'Day C — Pull', ex: [2, 5, 3] },
]
const SCHEDULE = [1, 3, 5] // Mon / Wed / Fri
const MEALS = ['Oats with banana & milk', 'Chicken rice bowl', 'Paneer roti & dal', 'Greek yogurt & nuts', 'Egg bhurji & toast']

// Deterministic pseudo-random so every run produces the same demo.
let seed = 42
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

async function run() {
  const payload = await getPayload({ config })
  const existing = await payload.find({ collection: 'users', where: { email: { equals: COACH } }, limit: 1 })
  if (existing.docs.length) {
    console.log('Demo coach already exists — skipping.')
    process.exit(0)
  }

  await payload.create({ collection: 'users', data: { email: COACH, password: PASSWORD } })
  const exercises = []
  for (const e of EXERCISES) {
    exercises.push(
      await payload.create({
        collection: 'exercises',
        data: { name: e.name, muscleGroup: e.muscleGroup, equipment: e.equipment, trackingType: 'strength' },
      }),
    )
  }
  const foods = (await payload.find({ collection: 'foods', limit: 20, depth: 0 })).docs

  const now = new Date()
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const DAY = 86_400_000

  for (const t of TRAINEES) {
    const client = await payload.create({
      collection: 'clients',
      data: {
        name: t.name,
        email: t.email,
        password: PASSWORD,
        status: 'active',
        schedule: { slotTime: t.slot, days: ['1', '2', '3', '4', '5', '6'] },
        onboardedAt: new Date(today - 35 * DAY).toISOString(),
        dailyKcalTarget: t.goal === 'fat_loss' ? 1800 : 2600,
        profile: { goal: t.goal, experience: 'intermediate', gender: t.gender, birthDate: t.birthDate, heightCm: t.heightCm },
      },
    })

    const plan = await payload.create({
      collection: 'plans',
      data: {
        title: '4-Week Strength Foundation',
        description: '3 sessions a week. Add 2.5 kg when you hit the top of the rep range.',
        client: client.id,
        status: 'active',
        startDate: new Date(today - 28 * DAY).toISOString(),
      },
    })
    const micro = await payload.create({ collection: 'microcycles', data: { title: 'Week 1–4', plan: plan.id, order: 1 } })

    const workouts = []
    for (const [i, day] of DAYS.entries()) {
      const w = await payload.create({
        collection: 'workouts',
        data: { title: day.title, microcycle: micro.id, order: i + 1, sections: [{ title: 'Main' }] },
      })
      const group = await payload.create({
        collection: 'workout-groups',
        data: { workout: w.id, sectionRowId: w.sections?.[0]?.id, order: 1, protocol: 'standard' },
      })
      const rows = []
      for (const [j, exIndex] of day.ex.entries()) {
        const isPlank = exIndex === 7
        rows.push({
          exIndex,
          row: await payload.create({
            collection: 'workout-exercise-rows',
            data: {
              group: group.id,
              order: j + 1,
              exercise: exercises[exIndex].id,
              targetType: isPlank ? 'duration' : 'repetitions',
              rounds: '3',
              reps: isPlank ? undefined : '8-10',
              kg: isPlank ? undefined : String(Math.round(EXERCISES[exIndex].kg * t.strength)),
              durationSec: isPlank ? 45 : undefined,
              rest: '90',
            },
          }),
        })
      }
      workouts.push({ w, rows })
    }

    // History: last 28 days, Mon/Wed/Fri sessions, progressive overload.
    let sessionNo = 0
    let lastWorkoutAt: string | undefined
    for (let back = 27; back >= 1; back--) {
      const date = new Date(today - back * DAY)
      if (!SCHEDULE.includes(date.getUTCDay())) continue
      const planned = workouts[sessionNo % 3]
      sessionNo++
      if (rand() > t.consistency) continue
      const start = new Date(date.getTime() + (17 + Math.floor(rand() * 3)) * 3600_000)
      const end = new Date(start.getTime() + 55 * 60_000)
      const log = await payload.create({
        collection: 'workout-logs',
        data: {
          workout: planned.w.id,
          client: client.id,
          title: `${planned.w.title} — ${start.toLocaleDateString('en-GB')}`,
          startedAt: start.toISOString(),
          finishedAt: end.toISOString(),
          completedAt: end.toISOString(),
        },
      })
      lastWorkoutAt = end.toISOString()
      const week = Math.floor((27 - back) / 7)
      for (const { exIndex, row } of planned.rows) {
        for (let s = 1; s <= 3; s++) {
          const isPlank = exIndex === 7
          await payload.create({
            collection: 'set-logs',
            data: {
              session: log.id,
              client: client.id,
              exercise: exercises[exIndex].id,
              exerciseName: EXERCISES[exIndex].name,
              exerciseRow: row.id,
              setNumber: s,
              setType: 'normal',
              weightLeft: isPlank ? undefined : Math.round(EXERCISES[exIndex].kg * t.strength + week * 2.5),
              isBodyweight: isPlank,
              durationSec: isPlank ? 45 + week * 5 : undefined,
              ...(isPlank ? {} : (() => { const r = String(10 - s + (rand() > 0.5 ? 1 : 0)); return { repsLeft: r } })()),
              rir: '2',
              completedAt: end.toISOString(),
            },
          })
        }
      }
    }
    if (lastWorkoutAt) await payload.update({ collection: 'clients', id: client.id, data: { lastWorkoutAt } })

    // Meals: 2 a day on most recent days (logged diligently by consistent trainees).
    for (let back = 13; back >= 0; back--) {
      if (rand() > t.consistency) continue
      const entryDate = new Date(today - back * DAY).toISOString()
      for (let m = 0; m < 2; m++) {
        const food = foods[Math.floor(rand() * foods.length)]
        await payload.create({
          collection: 'diary-entries',
          data: {
            client: client.id,
            entryDate,
            kind: 'meal',
            text: MEALS[Math.floor(rand() * MEALS.length)],
            items: food ? [{ food: food.id, grams: 150 + Math.round(rand() * 150) }] : [],
          },
        })
      }
    }

    // Weekly body check-ins.
    for (let w = 4; w >= 0; w--) {
      await payload.create({
        collection: 'body-measurements',
        data: {
          client: client.id,
          measuredAt: new Date(today - w * 7 * DAY).toISOString(),
          weightKg: Math.round((t.goal === "fat_loss" ? 78 - (4 - w) * 0.6 : 70 + (4 - w) * 0.3) * 2) / 2,
          waistCm: t.goal === 'fat_loss' ? 88 - (4 - w) : 80,
        },
      })
    }
    console.log(`Seeded ${t.name}`)
  }
  console.log('Demo seed complete.')
  process.exit(0)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
