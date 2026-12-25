import { redirect } from 'next/navigation'

/** The diary was removed; old links and Home Screen shortcuts land on Progress. */
export default function DiaryPage() {
  redirect('/progress')
}
