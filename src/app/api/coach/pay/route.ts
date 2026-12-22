import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'

/** One tap "Mark paid": records today's payment of the monthly fee; due date rolls a month. */
export async function POST(request: Request) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const { clientId } = ((await request.json().catch(() => null)) ?? {}) as { clientId?: number }
  if (!clientId) return Response.json({ message: 'clientId required' }, { status: 400 })
  const c = await payload.findByID({ collection: 'clients', id: clientId, depth: 0, overrideAccess: true })
  const payments = [...(c.fees?.payments ?? []), { paidOn: new Date().toISOString(), amount: c.fees?.monthlyFee ?? null, note: 'Marked paid' }]
  await payload.update({
    collection: 'clients',
    id: clientId,
    data: { fees: { ...c.fees, payments } },
    overrideAccess: true,
    user,
  })
  return Response.json({ ok: true })
}
