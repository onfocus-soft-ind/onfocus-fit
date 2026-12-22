import 'server-only'
import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'

/** Coach-only pages: returns payload; sends anyone else to the coach login. */
export async function requireCoach() {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'users') redirect('/admin/login?redirect=/coach')
  return payload
}
