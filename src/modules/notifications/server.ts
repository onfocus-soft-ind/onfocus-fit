import type { Payload } from 'payload'
import * as webpush from 'web-push'

export type PushMessage = { title: string; body: string; url?: string }

let configured = false
function configure() {
  if (configured) return true
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return false
  webpush.setVapidDetails('mailto:hello@onfocussoft.com', pub, priv)
  configured = true
  return true
}

/** Pushes to every device of the given trainees (null = all). Dead subscriptions are pruned. */
export async function sendPushToClients(payload: Payload, clientIds: number[] | null, msg: PushMessage) {
  if (!configure()) return { sent: 0 }
  const subs = await payload.find({
    collection: 'push-subscriptions',
    where: clientIds ? { client: { in: clientIds } } : {},
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  let sent = 0
  await Promise.all(
    subs.docs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(msg),
        )
        sent++
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await payload.delete({ collection: 'push-subscriptions', id: sub.id, overrideAccess: true })
        }
      }
    }),
  )
  return { sent }
}
