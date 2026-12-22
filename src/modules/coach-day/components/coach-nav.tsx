'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'
import { CalendarCheck, MessageCircle, Users } from 'lucide-react'

const TABS = [
  { href: '/coach', label: 'Today', icon: CalendarCheck, exact: true },
  { href: '/coach/trainees', label: 'Trainees', icon: Users, exact: false },
  { href: '/coach/message', label: 'Message', icon: MessageCircle, exact: false },
]

/** The coach's only navigation: three big tabs. */
export function CoachNav() {
  const path = usePathname().replace(/^\/(pl|en)(?=\/|$)/, '') || '/'
  if (path.startsWith('/coach/session')) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ui-border-base bg-ui-bg-component pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-xl">
        {TABS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? path === href : path.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className="flex flex-1 flex-col items-center gap-1 py-3 text-xs font-semibold"
              style={{ color: active ? 'var(--color-stat-blue)' : '#64748b' }}
            >
              <Icon size={24} />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
