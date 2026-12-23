import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { addDay, addExercise, copyPlan, loadPlan, moveRow, removeDay, removeRow, updateRow } from '@/modules/coach-day/plan'

type Body = {
  action: 'addDay' | 'renameDay' | 'removeDay' | 'addExercise' | 'updateRow' | 'removeRow' | 'moveRow' | 'copyFrom'
  clientId: number
  workoutId?: number
  rowId?: number
  exerciseId?: number
  title?: string
  dir?: -1 | 1
  fromClientId?: number
  sets?: number
  reps?: string
  kg?: number | null
  sec?: number | null
}

/** Every plan edit goes through here; returns the trainee's fresh plan. */
export async function POST(request: Request) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const b = ((await request.json().catch(() => null)) ?? {}) as Body
  if (!b.clientId) return Response.json({ message: 'clientId required' }, { status: 400 })
  try {
    switch (b.action) {
      case 'addDay': await addDay(payload, b.clientId, b.title); break
      case 'renameDay': await payload.update({ collection: 'workouts', id: b.workoutId!, data: { title: (b.title || 'Day').slice(0, 60) }, overrideAccess: true }); break
      case 'removeDay': await removeDay(payload, b.clientId, b.workoutId!); break
      case 'addExercise': await addExercise(payload, b.workoutId!, b.exerciseId!); break
      case 'updateRow': await updateRow(payload, b.rowId!, b); break
      case 'removeRow': await removeRow(payload, b.clientId, b.rowId!); break
      case 'moveRow': await moveRow(payload, b.rowId!, b.dir ?? 1); break
      case 'copyFrom': await copyPlan(payload, b.fromClientId!, b.clientId); break
    }
    return Response.json({ ok: true, days: await loadPlan(payload, b.clientId) })
  } catch (e) {
    return Response.json({ message: e instanceof Error ? e.message : 'Could not save.' }, { status: 400 })
  }
}
