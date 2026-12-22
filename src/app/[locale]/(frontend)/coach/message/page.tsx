import { requireCoach } from '@/modules/coach-day/auth'
import { MessageComposer } from '@/modules/coach-day/components/quick-actions'

export const dynamic = 'force-dynamic'

export default async function CoachMessagePage() {
  const payload = await requireCoach()
  const clients = await payload.find({
    collection: 'clients',
    where: { status: { equals: 'active' } },
    sort: 'name',
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return (
    <div className="mx-auto max-w-xl px-4 pt-5">
      <h1 className="mb-4 font-display text-4xl font-black uppercase italic leading-none">Message</h1>
      <MessageComposer trainees={clients.docs.map((c) => ({ id: c.id, name: c.name || c.email, phone: c.phone }))} />
    </div>
  )
}
