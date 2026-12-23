import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { attendanceCalendar, weightSeries } from '@/modules/gamification/trainee'
import { AttendanceCalendar, WeightLine } from '@/modules/gamification/components'
import { WeightLogger } from '@/modules/coach-day/components/trainee-editor'
import { getTranslations } from 'next-intl/server'
import { LogoutButton } from '@/components/common/logout-button'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { ProgressChart } from '@/modules/training/components/progress-chart'
import {
  loadExerciseProgress,
  resolveHistoryViewer,
} from '@/modules/training/logs/server'

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>
}) {
  const { client } = await searchParams
  const viewer = await resolveHistoryViewer(client)
  if (!viewer) redirect('/login')
  if (viewer.clientId === null) redirect('/admin')

  const t = await getTranslations('progress')
  const payload = await getPayload({ config: await config })
  const me = await payload.findByID({ collection: 'clients', id: viewer.clientId, depth: 0, overrideAccess: true })
  const [series, cal, weight] = await Promise.all([
    loadExerciseProgress(viewer.clientId),
    attendanceCalendar(viewer.clientId, me.schedule?.days, 5),
    weightSeries(viewer.clientId),
  ])

  return (
    <PageContainer>
      <div className="pb-6">
        <PageHeader
          className="mb-4 sm:mb-7"
          title={t('title')}
          subtitle={t('subtitle')}
          right={viewer.kind === 'client' ? <LogoutButton /> : undefined}
        />

        <section className="mb-4 rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Attendance</h2>
            <span className="text-sm font-semibold">{cal.attended} of {cal.planned} this month</span>
          </div>
          <AttendanceCalendar cells={cal.cells} />
        </section>

        <section className="mb-4 rounded-2xl border border-ui-border-base bg-ui-bg-component p-4">
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Body weight</h2>
          <WeightLine points={weight} />
          <WeightLogger clientId={viewer.clientId} last={weight.at(-1)?.kg} />
        </section>

        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ui-fg-muted">Strength</h2>
        {series.length === 0 ? (
          <div className="py-10 text-center text-sm text-ui-fg-muted">{t('empty')}</div>
        ) : (
          <ProgressChart series={series} />
        )}
        <Link href={viewer.kind === 'client' ? '/history' : `/history?client=${viewer.clientId}`} className="mt-4 block text-center text-sm text-ui-fg-muted">See every past session →</Link>
      </div>
    </PageContainer>
  )
}
