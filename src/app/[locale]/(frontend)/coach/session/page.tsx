import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { loadSessionPlan } from '@/modules/coach-day/server'
import { SessionLogger } from '@/modules/coach-day/components/session-logger'

export const dynamic = 'force-dynamic'

export default async function CoachSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; workout?: string; log?: string }>
}) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') redirect('/admin/login?redirect=/coach')

  const params = await searchParams
  const clientId = Number(params.client)
  const workoutId = Number(params.workout)
  if (!Number.isInteger(clientId) || !Number.isInteger(workoutId)) redirect('/coach')
  const logId = params.log ? Number(params.log) : null
  const plan = await loadSessionPlan(clientId, workoutId, logId)
  const already = logId
    ? (
        await payload.find({
          collection: 'set-logs',
          where: { session: { equals: logId } },
          sort: 'createdAt',
          depth: 0,
          pagination: false,
          overrideAccess: true,
        })
      ).docs
        .map((d) => ({
          exIdx: plan.exercises.findIndex((e) => e.rowId === (typeof d.exerciseRow === 'object' ? d.exerciseRow?.id : d.exerciseRow)),
          setNo: d.setNumber ?? 1,
          kg: d.weightLeft ?? null,
          reps: d.repsLeft ? Number(d.repsLeft) : null,
          sec: d.durationSec ?? null,
        }))
        .filter((l) => l.exIdx >= 0)
    : []

  const lib = await payload.find({
    collection: 'exercises',
    where: { archived: { not_equals: true } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const library = lib.docs.map((e) => ({ id: e.id, name: e.name, group: e.muscleGroup || 'Other', cardio: e.trackingType === 'cardio' }))

  return (
    <SessionLogger
      library={library}
      clientId={clientId}
      clientName={plan.clientName}
      workoutId={workoutId}
      workoutTitle={plan.workoutTitle}
      exercises={plan.exercises}
      existingLogId={logId}
      initialLogged={already}
    />
  )
}
