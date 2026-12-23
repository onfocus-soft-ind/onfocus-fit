import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'

type Body = {
  id?: number
  name?: string
  email?: string
  password?: string
  phone?: string | null
  status?: 'active' | 'archived'
  slotTime?: string | null
  days?: string[]
  monthlyFee?: number | null
  nextDueDate?: string | null
  gender?: string | null
  birthDate?: string | null
  heightCm?: number | null
  goal?: string | null
  notes?: string | null
}

async function coach() {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  return { payload, user: user?.collection === 'users' ? user : null }
}

const fail = (message: string, status = 400) => Response.json({ message }, { status })

/** Coach adds (no id) or edits (id) a trainee in one call. */
export async function POST(request: Request) {
  const { payload, user } = await coach()
  if (!user) return fail('Unauthorized', 401)
  const b = ((await request.json().catch(() => null)) ?? {}) as Body
  if (!b.name?.trim()) return fail('Name is required.')
  if (b.slotTime && !/^\d{2}:\d{2}$/.test(b.slotTime)) return fail('Time must look like 06:00.')
  if (b.password && b.password.length < 6) return fail('Password needs at least 6 characters.')

  const existing = b.id ? await payload.findByID({ collection: 'clients', id: b.id, depth: 0, overrideAccess: true }) : null
  const data = {
    name: b.name.trim(),
    ...(b.email ? { email: b.email.trim().toLowerCase() } : {}),
    ...(b.password ? { password: b.password } : {}),
    phone: b.phone || null,
    status: b.status ?? 'active',
    notes: b.notes || null,
    schedule: { slotTime: b.slotTime || null, days: (b.days ?? []) as ('0' | '1' | '2' | '3' | '4' | '5' | '6')[] },
    fees: { ...(existing?.fees ?? {}), monthlyFee: b.monthlyFee ?? null, nextDueDate: b.nextDueDate || null },
    profile: {
      ...(existing?.profile ?? {}),
      gender: (b.gender || null) as 'male' | 'female' | 'other' | null,
      birthDate: b.birthDate || null,
      heightCm: b.heightCm ?? null,
      goal: (b.goal || null) as 'build_muscle' | 'gain_strength' | 'fat_loss' | null,
    },
  }
  try {
    if (existing) {
      await payload.update({ collection: 'clients', id: existing.id, data, overrideAccess: true, user, context: { allowShortPassword: true } })
      return Response.json({ ok: true, id: existing.id })
    }
    if (!b.email || !b.password) return fail('Email and password are needed for a new trainee.')
    // Coach sets everything, so skip the trainee onboarding wizard.
    const doc = await payload.create({
      collection: 'clients',
      data: { ...data, email: b.email.trim().toLowerCase(), password: b.password, onboardedAt: new Date().toISOString() },
      overrideAccess: true,
      user,
      context: { allowShortPassword: true },
    })
    return Response.json({ ok: true, id: doc.id })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Could not save.'
    return fail(/unique|already|invalid: email/i.test(msg) ? 'That email is already used by another trainee.' : msg)
  }
}

/** Coach deletes a trainee and everything they logged. */
export async function DELETE(request: Request) {
  const { payload, user } = await coach()
  if (!user) return fail('Unauthorized', 401)
  const id = Number(new URL(request.url).searchParams.get('id'))
  if (!id) return fail('id required')
  const byClient = { client: { equals: id } }
  const opts = { overrideAccess: true } as const
  for (const collection of ['set-logs', 'workout-logs', 'diary-entries', 'body-measurements', 'attendance', 'coach-messages', 'push-subscriptions', 'plans'] as const) {
    await payload.delete({ collection, where: byClient, ...opts }).catch(() => null)
  }
  await payload.delete({ collection: 'clients', id, ...opts })
  return Response.json({ ok: true })
}
