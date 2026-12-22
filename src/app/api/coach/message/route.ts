import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'

/** Coach sends a message to one trainee or everyone (pushed to phones that opted in). */
export async function POST(request: Request) {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') return Response.json({ message: 'Unauthorized' }, { status: 401 })
  const body = ((await request.json().catch(() => null)) ?? {}) as { clientId?: number | null; text?: string; kind?: string }
  const text = body.text?.trim()
  if (!text) return Response.json({ message: 'Write a message first.' }, { status: 400 })
  await payload.create({
    collection: 'coach-messages',
    data: {
      text: text.slice(0, 500),
      kind: body.kind === 'guidance' ? 'guidance' : 'motivation',
      ...(body.clientId ? { client: body.clientId } : {}),
    },
    overrideAccess: true,
  })
  return Response.json({ ok: true })
}
