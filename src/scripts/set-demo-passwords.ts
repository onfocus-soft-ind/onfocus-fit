/** Sets demo login passwords from env: COACH_EMAIL/COACH_PASSWORD, TRAINEE_EMAIL/TRAINEE_PASSWORD. */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../payload.config.js'

async function run() {
  const payload = await getPayload({ config })
  const jobs = [
    ['users', process.env.COACH_EMAIL, process.env.COACH_PASSWORD],
    ['clients', process.env.TRAINEE_EMAIL, process.env.TRAINEE_PASSWORD],
  ] as const
  for (const [collection, email, password] of jobs) {
    if (!email || !password) continue
    // Update by id: bulk (where) updates don't re-hash the password.
    const found = await payload.find({ collection, where: { email: { equals: email } }, limit: 1, overrideAccess: true })
    const doc = found.docs[0]
    if (!doc) { console.log(`${collection} ${email}: NOT FOUND`); continue }
    await payload.update({ collection, id: doc.id, data: { password }, overrideAccess: true, context: { allowShortPassword: true } })
    await payload.unlock({ collection, data: { email, password }, overrideAccess: true }).catch(() => {})
    console.log(`${collection} ${email}: updated`)
  }
  // Demo coach card (only fills empty fields; the coach edits it in My profile).
  const coach = await payload.find({ collection: 'users', where: { email: { equals: process.env.COACH_EMAIL ?? '' } }, limit: 1, overrideAccess: true })
  const c = coach.docs[0]
  if (c && !c.name) {
    await payload.update({
      collection: 'users',
      id: c.id,
      overrideAccess: true,
      data: { name: 'Head Coach', title: 'Strength & conditioning coach', bio: 'One-on-one sessions, one hour each. Show up, work hard, and I will track every rep.' },
    })
  }
  process.exit(0)
}
run().catch((e) => { console.error(e.message); process.exit(1) })
