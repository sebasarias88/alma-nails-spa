import { cx } from '@/components/ui'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { useAuth, useBootstrap, useRole } from '@/lib/queries'
import { itemsFor } from './menu'
import { LogoutButton } from './AppShell'
import { StaffAvatar } from './pickers'
import { Stagger, StaggerItem } from '@/components/motion'

export function More() {
  const { role, user } = useRole()
  const auth = useAuth()
  const me = useBootstrap().data?.staff.find(s => s.id === user?.staffId) ?? null
  const items = itemsFor(role, !!auth.data?.demo)
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Más</h1>
      <Stagger as="ul" className="flex flex-col overflow-hidden rounded-card bg-surface ring-1 ring-nude/60 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:bg-transparent lg:ring-0">
        {items.map(i => (
          <StaggerItem as="li" key={i.to} className="border-b border-nude/50 last:border-0 lg:border-0">
            <Link to={i.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-blush/40 lg:h-full lg:flex-col lg:items-start lg:gap-4 lg:rounded-card lg:bg-surface lg:p-5 lg:ring-1 lg:ring-nude/60 lg:transition-shadow lg:hover:bg-surface lg:hover:shadow-md">
              <span className="grid size-10 place-items-center rounded-full bg-blush text-clay lg:size-11">
                <i.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold lg:text-[17px]">{i.label}</span>
                <span className="block truncate text-sm text-muted lg:mt-1 lg:whitespace-normal">{i.hint}</span>
              </span>
              <ChevronRight className="size-5 text-muted lg:hidden" />
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
      {/* Phone: who is signed in, and the way out (on desktop it lives in the sidebar). */}
      <div className="flex flex-col gap-3 rounded-card bg-surface p-4 ring-1 ring-nude/60 md:hidden">
        <div className="flex items-center gap-3">
          <StaffAvatar staff={me} size="sm" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-semibold">{user?.name}</p>
            <p className="truncate text-sm text-muted">{user?.email}</p>
          </div>
        </div>
        <LogoutButton className="h-11" />
      </div>
      <a href="/" target="_blank" rel="noopener" className="text-center text-sm font-semibold text-clay underline lg:hidden">
        Ver la página de reservas
      </a>
    </div>
  )
}

export function SubPage({ title, children, intro, wide }: { title: string; children: ReactNode; intro?: ReactNode; wide?: boolean }) {
  return (
    <div className={cx('flex flex-col gap-5', !wide && 'lg:max-w-3xl')}>
      <Link to="/app/mas" className="flex items-center gap-1 text-sm font-semibold text-clay lg:hidden">
        <ArrowLeft className="size-4" /> Más
      </Link>
      <div>
        <h1 className="font-display text-4xl leading-tight font-semibold">{title}</h1>
        {intro && <p className="mt-1 text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  )
}
