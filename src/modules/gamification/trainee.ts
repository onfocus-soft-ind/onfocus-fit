import 'server-only'

import { fmtDuration } from '@/modules/coach-day/format'
import { getPayload } from 'payload'
import config from '@/payload.config'

const relId = (v: number | { id: number } | null | undefined): number | null =>
  v && typeof v === 'object' ? v.id : (v ?? null)
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)

/** Next scheduled slot from the coach-set time + weekdays (IST). */
export function nextSession(slotTime?: string | null, days?: string[] | null) {
  if (!slotTime || !days?.length) return null
  const [h, m] = slotTime.split(':').map(Number)
  const now = new Date()
  for (let add = 0; add < 8; add++) {
    const d = new Date(now.getTime() + add * 86_400_000)
    const day = istDay(d)
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
    if (!days.includes(String(weekday))) continue
    const start = new Date(`${day}T${slotTime}:00+05:30`)
    if (start.getTime() < now.getTime() - 30 * 60_000) continue
    const label = add === 0 ? 'Today' : add === 1 ? 'Tomorrow' : DAY_NAMES[weekday]
    const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
    return `${label} · ${time}`
  }
  return null
}

/** Day-by-day attendance for the last `weeks` weeks: coach marks, else a completed workout counts as present. */
export async function attendanceCalendar(clientId: number, days: string[] | null | undefined, weeks = 5) {
  const payload = await getPayload({ config: await config })
  const since = new Date(Date.now() - weeks * 7 * 86_400_000)
  const [marks, logs] = await Promise.all([
    payload.find({ collection: 'attendance', where: { client: { equals: clientId } }, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({
      collection: 'workout-logs',
      where: { and: [{ client: { equals: clientId } }, { completedAt: { greater_than: since.toISOString() } }] },
      depth: 0,
      pagination: false,
      overrideAccess: true,
    }),
  ])
  const byDay = new Map<string, 'present' | 'late' | 'absent'>()
  for (const l of logs.docs) if (l.completedAt) byDay.set(istDay(new Date(l.completedAt)), 'present')
  for (const a of marks.docs) if (relId(a.client) === clientId) byDay.set(a.day, a.status as 'present' | 'late' | 'absent')

  const today = istDay(new Date())
  const cells: { day: string; status: 'present' | 'late' | 'absent' | 'missed' | 'rest' | 'future' }[] = []
  // Start on the Monday `weeks` weeks back so rows line up Mon..Sun.
  const t = new Date(`${today}T12:00:00Z`)
  const back = ((t.getUTCDay() + 6) % 7) + (weeks - 1) * 7
  for (let i = back; i > back - weeks * 7; i--) {
    const d = new Date(t.getTime() - i * 86_400_000).toISOString().slice(0, 10)
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay()
    const mark = byDay.get(d)
    const scheduled = days?.includes(String(wd)) ?? false
    cells.push({
      day: d,
      status: d > today ? 'future' : mark ?? (scheduled && d < today ? 'missed' : 'rest'),
    })
  }
  const thisMonth = today.slice(0, 7)
  const monthCells = cells.filter((c) => c.day.startsWith(thisMonth))
  const attended = monthCells.filter((c) => c.status === 'present' || c.status === 'late').length
  const planned = monthCells.filter((c) => ['present', 'late', 'absent', 'missed'].includes(c.status)).length
  return { cells, attended, planned }
}

/** The latest completed session, sets grouped per exercise. */
export async function lastSession(clientId: number) {
  const payload = await getPayload({ config: await config })
  const logs = await payload.find({
    collection: 'workout-logs',
    where: { and: [{ client: { equals: clientId } }, { completedAt: { exists: true } }] },
    sort: '-completedAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const log = logs.docs[0]
  if (!log) return null
  const sets = await payload.find({
    collection: 'set-logs',
    where: { session: { equals: log.id } },
    sort: 'createdAt',
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  const groups = new Map<string, string[]>()
  for (const s of sets.docs) {
    const name = s.exerciseName || 'Exercise'
    const v = s.durationSec ? fmtDuration(s.durationSec) : s.weightLeft ? `${s.weightLeft}×${s.repsLeft ?? '–'}` : `BW×${s.repsLeft ?? '–'}`
    groups.set(name, [...(groups.get(name) ?? []), v])
  }
  return {
    date: new Date(log.completedAt!).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
    title: (log.title ?? '').split(' — ')[0],
    exercises: [...groups.entries()].map(([name, values]) => ({ name, values })),
  }
}

export async function weightSeries(clientId: number) {
  const payload = await getPayload({ config: await config })
  const res = await payload.find({
    collection: 'body-measurements',
    where: { and: [{ client: { equals: clientId } }, { weightKg: { exists: true } }] },
    sort: 'measuredAt',
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return res.docs.map((d) => ({ date: d.measuredAt.slice(0, 10), kg: d.weightKg as number }))
}

/** Public coach card for trainees (single-coach app: the first coach account). */
export async function coachCard() {
  const payload = await getPayload({ config: await config })
  const res = await payload.find({ collection: 'users', sort: 'createdAt', limit: 1, depth: 0, overrideAccess: true })
  const c = res.docs[0]
  if (!c) return null
  return { name: c.name || 'Your coach', title: c.title ?? null, phone: c.phone ?? null, bio: c.bio ?? null, photo: c.photo ?? null }
}
