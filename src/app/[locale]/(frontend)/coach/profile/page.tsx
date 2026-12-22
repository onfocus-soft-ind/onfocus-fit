import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { requireCoach } from '@/modules/coach-day/auth'
import { ProfileForm } from '@/modules/profile/components'

export const dynamic = 'force-dynamic'

export default async function CoachProfilePage() {
  const payload = await requireCoach()
  const { user } = await payload.auth({ headers: await getHeaders() })
  const me = await payload.findByID({ collection: 'users', id: user!.id, depth: 0, overrideAccess: true })
  return (
    <div className="mx-auto max-w-xl px-4 pt-5">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-4xl font-black uppercase italic leading-none">My profile</h1>
        <Link href="/coach" className="text-sm text-ui-fg-muted">✕</Link>
      </div>
      <p className="mb-4 text-sm text-ui-fg-muted">Your trainees see this on their home screen.</p>
      <ProfileForm
        endpoint={`/api/users/${me.id}`}
        done="/coach"
        initial={{ name: me.name ?? '', title: me.title ?? '', phone: me.phone ?? '', bio: me.bio ?? '', photo: me.photo ?? '' }}
        fields={[
          { name: 'name', label: 'Name', placeholder: 'Coach Ravi' },
          { name: 'title', label: 'Title', placeholder: 'Strength & conditioning coach' },
          { name: 'phone', label: 'Phone', type: 'tel', placeholder: '98xxxxxxxx' },
          { name: 'bio', label: 'About you', type: 'textarea', placeholder: '10 years coaching. Certified… What trainees should know.' },
        ]}
      />
      <Link href="/admin/logout" className="mt-6 block text-center text-sm text-ui-fg-muted">Sign out</Link>
    </div>
  )
}
