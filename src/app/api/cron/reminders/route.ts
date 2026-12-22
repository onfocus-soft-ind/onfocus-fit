import { getPayload } from 'payload'
import config from '@/payload.config'
import { sendPushToClients } from '@/modules/notifications/server'

const MOTIVATION = [
  'Discipline beats motivation. Lay out your kit tonight.',
  'Small reps, every day. That is how strong is built.',
  'You did not come this far to only come this far.',
  'Sleep early — tomorrow’s session starts tonight.',
  'Show up. Log it. Level up.',
]

/**
 * Daily evening job (Vercel Cron, ~8 pm IST): reminds each active trainee
 * of tomorrow morning's session and adds a line of motivation.
 */
export async function GET(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 })
  }
  const payload = await getPayload({ config: await config })
  const clients = await payload.find({
    collection: 'clients',
    where: { status: { equals: 'active' } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const quote = MOTIVATION[new Date().getUTCDate() % MOTIVATION.length]
  let sent = 0
  for (const client of clients.docs) {
    const first = (client.name || 'there').split(' ')[0]
    const text = `Hi ${first}, training tomorrow morning — be ready! ${quote}`
    await payload.create({
      collection: 'coach-messages',
      data: { client: client.id, kind: 'reminder', text },
      overrideAccess: true,
    })
    sent += (await sendPushToClients(payload, [client.id], { title: 'Tomorrow’s session', body: text, url: '/' })).sent
  }
  return Response.json({ trainees: clients.docs.length, pushed: sent })
}
