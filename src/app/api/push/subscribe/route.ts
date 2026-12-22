import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'

/** Saves the signed-in trainee's push subscription (idempotent on endpoint). */
export async function POST(request: Request) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'clients') return Response.json({ message: 'Unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as
    | { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
    | null
  if (!body?.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return Response.json({ message: 'Invalid subscription' }, { status: 400 })
  }
  const existing = await payload.find({
    collection: 'push-subscriptions',
    where: { endpoint: { equals: body.endpoint } },
    limit: 1,
    overrideAccess: true,
  })
  const data = { client: user.id, endpoint: body.endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth }
  if (existing.docs[0]) {
    await payload.update({ collection: 'push-subscriptions', id: existing.docs[0].id, data, overrideAccess: true })
  } else {
    await payload.create({ collection: 'push-subscriptions', data, overrideAccess: true })
  }
  return Response.json({ ok: true })
}
