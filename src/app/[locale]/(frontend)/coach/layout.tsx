import { CoachNav } from '@/modules/coach-day/components/coach-nav'

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="pb-24">{children}</div>
      <CoachNav />
    </>
  )
}
