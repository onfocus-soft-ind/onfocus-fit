import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { LogoutButton } from '@/components/common/logout-button'
import { ProfileForm } from '@/modules/profile/components'

export const dynamic = 'force-dynamic'

export default async function TraineeProfilePage() {
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (user?.collection !== 'clients') redirect('/login')
  const me = await payload.findByID({ collection: 'clients', id: user.id, depth: 0, overrideAccess: true })
  return (
    <div className="mx-auto max-w-xl px-4 pt-5 pb-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-4xl font-black uppercase italic leading-none">My profile</h1>
        <Link href="/" className="text-sm text-ui-fg-muted">✕</Link>
      </div>
      <ProfileForm
        endpoint={`/api/clients/${me.id}`}
        done="/"
        initial={{
          name: me.name ?? '',
          phone: me.phone ?? '',
          photo: me.photo ?? '',
          'profile.gender': me.profile?.gender ?? '',
          'profile.birthDate': me.profile?.birthDate?.slice(0, 10) ?? '',
          'profile.heightCm': me.profile?.heightCm ?? '',
          'profile.goal': me.profile?.goal ?? '',
          'profile.experience': me.profile?.experience ?? '',
        }}
        fields={[
          { name: 'name', label: 'Name' },
          { name: 'phone', label: 'Phone', type: 'tel' },
          { name: 'profile.gender', label: 'Gender', type: 'select', options: [{ label: 'Male', value: 'male' }, { label: 'Female', value: 'female' }, { label: 'Other', value: 'other' }] },
          { name: 'profile.birthDate', label: 'Birthday', type: 'date' },
          { name: 'profile.heightCm', label: 'Height (cm)', type: 'number' },
          { name: 'profile.goal', label: 'Goal', type: 'select', options: [{ label: 'Build muscle', value: 'build_muscle' }, { label: 'Gain strength', value: 'gain_strength' }, { label: 'Fat loss', value: 'fat_loss' }] },
          { name: 'profile.experience', label: 'Experience', type: 'select', options: [{ label: 'Beginner (0–1y)', value: 'beginner' }, { label: 'Intermediate (1–3y)', value: 'intermediate' }, { label: 'Advanced (3y+)', value: 'advanced' }] },
        ]}
      />
      <div className="mt-6 flex justify-center"><LogoutButton /></div>
    </div>
  )
}
