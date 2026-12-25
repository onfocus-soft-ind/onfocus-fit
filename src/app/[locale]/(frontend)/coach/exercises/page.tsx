import { requireCoach } from '@/modules/coach-day/auth'
import { ExerciseLibrary, type LibEx } from '@/modules/coach-day/components/exercise-library'

export const dynamic = 'force-dynamic'

/** Every exercise the coach can pick, grouped by body part, with add / edit / delete. */
export default async function CoachExercisesPage() {
  const payload = await requireCoach()
  const res = await payload.find({ collection: 'exercises', depth: 0, pagination: false, sort: 'name', overrideAccess: true })
  const initial: LibEx[] = res.docs.map((e) => ({
    id: e.id,
    name: e.name,
    group: e.muscleGroup ?? '',
    cardio: e.trackingType === 'cardio',
    archived: !!e.archived,
  }))
  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-5">
      <h1 className="font-display text-4xl font-black uppercase italic leading-none">Exercises</h1>
      <p className="mb-5 mt-1 text-sm text-ui-fg-muted">Tap one to edit or delete it.</p>
      <ExerciseLibrary initial={initial} />
    </div>
  )
}
