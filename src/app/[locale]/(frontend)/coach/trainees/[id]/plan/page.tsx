import Link from 'next/link'
import { requireCoach } from '@/modules/coach-day/auth'
import { loadPlan } from '@/modules/coach-day/plan'
import { PlanEditor } from '@/modules/coach-day/components/plan-editor'

export const dynamic = 'force-dynamic'

export default async function TraineePlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const clientId = Number(id)
  const payload = await requireCoach()
  const [client, days, lib, clients] = await Promise.all([
    payload.findByID({ collection: 'clients', id: clientId, depth: 0, overrideAccess: true }),
    loadPlan(payload, clientId),
    payload.find({ collection: 'exercises', where: { archived: { not_equals: true } }, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'clients', where: { and: [{ status: { equals: 'active' } }, { id: { not_equals: clientId } }] }, sort: 'name', depth: 0, pagination: false, overrideAccess: true }),
  ])
  const library = lib.docs.map((e) => ({ id: e.id, name: e.name, group: e.muscleGroup || 'Other', cardio: e.trackingType === 'cardio' }))
  return (
    <div className="mx-auto max-w-xl px-4 pb-6 pt-5">
      <div className="mb-1 flex items-center justify-between">
        <h1 className="font-display text-3xl font-black uppercase italic leading-none">{client.name}’s plan</h1>
        <Link href="/coach/trainees" className="text-sm text-ui-fg-muted">✕</Link>
      </div>
      <p className="mb-4 text-sm text-ui-fg-muted">Tap a day to open it. Changes save by themselves.</p>
      <PlanEditor clientId={clientId} initial={days} library={library} others={clients.docs.map((c) => ({ id: c.id, name: c.name || c.email }))} />
    </div>
  )
}
