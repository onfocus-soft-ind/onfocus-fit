import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { gymToday } from '@/modules/coach-day/server'

/** Coach marks a trainee present/late/absent for today (upsert, one per day). */
export async function POST(request: Request) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { clientId?: number; status?: string } | null
  const status = body?.status
  if (!body?.clientId || !['present', 'late', 'absent'].includes(status ?? '')) {
    return Response.json({ message: 'clientId and status required' }, { status: 400 })
  }
  const { day } = gymToday()
  const existing = await payload.find({
    collection: 'attendance',
    where: { and: [{ client: { equals: body.clientId } }, { day: { equals: day } }] },
    limit: 1,
    overrideAccess: true,
  })
  const data = { client: body.clientId, day, status: status as 'present' | 'late' | 'absent' }
  const doc = existing.docs[0]
    ? await payload.update({ collection: 'attendance', id: existing.docs[0].id, data, overrideAccess: true })
    : await payload.create({ collection: 'attendance', data, overrideAccess: true })
  return Response.json({ doc })
}
