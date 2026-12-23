import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireCoach } from '@/modules/coach-day/auth'
import { TraineeEditor, WeightLogger, type TraineeForm } from '@/modules/coach-day/components/trainee-editor'
import { WeightLine } from '@/modules/gamification/components'
import { weightSeries } from '@/modules/gamification/trainee'

export const dynamic = 'force-dynamic'

const day = (v?: string | null) => (v ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(v)) : '')

export default async function TraineeEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const payload = await requireCoach()
  const isNew = id === 'new'
  const c = isNew ? null : await payload.findByID({ collection: 'clients', id: Number(id), depth: 0, overrideAccess: true }).catch(() => null)
  if (!isNew && !c) notFound()
  const weight = c ? await weightSeries(c.id) : []

  const initial: TraineeForm = {
    id: c?.id,
    name: c?.name ?? '',
    email: c?.email ?? '',
    password: '',
    phone: c?.phone ?? '',
    status: (c?.status as 'active' | 'archived') ?? 'active',
    slotTime: c?.schedule?.slotTime ?? '',
    days: c?.schedule?.days ?? ['1', '2', '3', '4', '5'],
    monthlyFee: c?.fees?.monthlyFee != null ? String(c.fees.monthlyFee) : '',
    nextDueDate: day(c?.fees?.nextDueDate),
    gender: c?.profile?.gender ?? '',
    birthDate: day(c?.profile?.birthDate),
    heightCm: c?.profile?.heightCm != null ? String(c.profile.heightCm) : '',
    goal: c?.profile?.goal ?? '',
    notes: c?.notes ?? '',
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-6 pt-5">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-3xl font-black uppercase italic leading-none">{isNew ? 'Add trainee' : c!.name}</h1>
        <Link href="/coach/trainees" className="text-sm text-ui-fg-muted">✕</Link>
      </div>
      {c && (
        <div className="mb-4 grid grid-cols-2 gap-2 text-center text-sm font-semibold">
          <Link href={`/coach/trainees/${c.id}/plan`} className="rounded-xl py-3 text-[#0a0b0e]" style={{ background: 'var(--color-stat-blue)' }}>📋 Plan</Link>
          <Link href={`/progress?client=${c.id}`} className="rounded-xl border border-ui-border-base py-3">📈 Progress</Link>
        </div>
      )}
      {c && (
        <section className="mb-4 rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Body weight</h2>
          <WeightLine points={weight} />
          <WeightLogger clientId={c.id} last={weight.at(-1)?.kg} />
        </section>
      )}
      <TraineeEditor initial={initial} />
    </div>
  )
}
