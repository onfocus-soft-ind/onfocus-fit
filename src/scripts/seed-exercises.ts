/** Common gym exercises grouped by body part. Idempotent: skips names that exist. */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config.js'

const LIBRARY: Record<string, string[]> = {
  Legs: ['Barbell Back Squat', 'Front Squat', 'Leg Press', 'Walking Lunge', 'Bulgarian Split Squat', 'Romanian Deadlift', 'Leg Extension', 'Leg Curl', 'Calf Raise', 'Hip Thrust', 'Goblet Squat'],
  Back: ['Deadlift', 'Bent-over Row', 'Lat Pulldown', 'Pull-up', 'Seated Cable Row', 'One-arm Dumbbell Row', 'T-bar Row', 'Back Extension'],
  Chest: ['Bench Press', 'Incline Bench Press', 'Dumbbell Bench Press', 'Incline Dumbbell Press', 'Chest Fly', 'Cable Crossover', 'Push-up', 'Dips'],
  Shoulders: ['Overhead Press', 'Dumbbell Shoulder Press', 'Lateral Raise', 'Front Raise', 'Rear Delt Fly', 'Face Pull', 'Upright Row', 'Shrug'],
  Arms: ['Barbell Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl', 'Tricep Pushdown', 'Skull Crusher', 'Overhead Tricep Extension', 'Close-grip Bench Press'],
  Core: ['Plank', 'Hanging Leg Raise', 'Cable Crunch', 'Russian Twist', 'Ab Wheel Rollout', 'Side Plank', 'Mountain Climbers'],
  Cardio: ['Treadmill Run', 'Cycling', 'Rowing Machine', 'Skipping Rope', 'Burpees', 'Stair Climber'],
}
const CARDIO_TRACKING = new Set(['Treadmill Run', 'Cycling', 'Rowing Machine', 'Stair Climber'])

async function run() {
  const payload = await getPayload({ config })
  const existing = await payload.find({ collection: 'exercises', depth: 0, pagination: false, overrideAccess: true })
  const byName = new Map(existing.docs.map((e) => [e.name.toLowerCase(), e]))
  let created = 0
  for (const [group, names] of Object.entries(LIBRARY)) {
    for (const name of names) {
      const found = byName.get(name.toLowerCase())
      if (found) {
        if (found.muscleGroup !== group) {
          await payload.update({ collection: 'exercises', id: found.id, data: { muscleGroup: group }, overrideAccess: true })
        }
        continue
      }
      await payload.create({
        collection: 'exercises',
        data: { name, muscleGroup: group, trackingType: CARDIO_TRACKING.has(name) ? 'cardio' : 'strength' },
        overrideAccess: true,
      })
      created++
    }
  }
  console.log(`Exercise library ready (${created} added).`)
  process.exit(0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
