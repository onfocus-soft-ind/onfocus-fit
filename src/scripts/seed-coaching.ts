/** Demo fees, phones and coach messages for the seeded trainees. Safe to re-run. */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config.js'

const DAY = 86_400_000
const PLAN: Record<string, { paidDaysAgo: number; fee: number; phone: string; notes: string }> = {
  'trainee@onfocusfit.app': { paidDaysAgo: 10, fee: 3000, phone: '+91 90000 00001', notes: 'Wants to bench 80 kg by March. Mornings only.' },
  'priya@onfocusfit.app': { paidDaysAgo: 27, fee: 2500, phone: '+91 90000 00002', notes: 'Fat loss focus; knee sensitive on lunges.' },
  'arjun@onfocusfit.app': { paidDaysAgo: 38, fee: 3000, phone: '+91 90000 00003', notes: 'Travels for work every other week.' },
  'kavya@onfocusfit.app': { paidDaysAgo: 45, fee: 2500, phone: '+91 90000 00004', notes: 'Needs encouragement; started 5 weeks ago.' },
}

async function run() {
  const payload = await getPayload({ config })
  const now = Date.now()
  for (const [email, p] of Object.entries(PLAN)) {
    const found = await payload.find({ collection: 'clients', where: { email: { equals: email } }, limit: 1 })
    const client = found.docs[0]
    if (!client) continue
    const paidOn = new Date(now - p.paidDaysAgo * DAY)
    const due = new Date(paidOn)
    due.setMonth(due.getMonth() + 1)
    await payload.update({
      collection: 'clients',
      id: client.id,
      data: {
        phone: p.phone,
        notes: p.notes,
        fees: {
          monthlyFee: p.fee,
          nextDueDate: due.toISOString(),
          payments: [{ paidOn: paidOn.toISOString(), amount: p.fee, note: 'UPI' }],
        },
      },
    })
  }
  const existing = await payload.count({ collection: 'coach-messages' })
  if (!existing.totalDocs) {
    await payload.create({ collection: 'coach-messages', data: { kind: 'motivation', text: 'Great week, team! Hydrate and sleep 7+ hours tonight.' } })
    const t = await payload.find({ collection: 'clients', where: { email: { equals: 'trainee@onfocusfit.app' } }, limit: 1 })
    if (t.docs[0]) {
      await payload.create({ collection: 'coach-messages', data: { client: t.docs[0].id, kind: 'guidance', text: 'Squat depth looked great Monday. Add 2.5 kg next session and keep 2 reps in reserve.' } })
    }
  }
  console.log('Coaching demo data ready.')
  process.exit(0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
