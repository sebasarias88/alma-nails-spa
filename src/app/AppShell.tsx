import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { Bell, CalendarDays, ExternalLink, HandCoins, Home, LogOut, Menu, Plus, ShoppingBag, Users, Wallet, WifiOff } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { formatShortDate, formatTime } from '@shared/format'
import type { Role } from '@shared/types'
import { api } from '@/lib/api'
import { AlmaLogo } from '@/components/brand'
import { AnimatePresence, m, PageIn, spring, Stagger, StaggerItem } from '@/components/motion'
import { useToast } from '@/components/toast'
import { cx, EmptyState, Sheet, Spinner } from '@/components/ui'
import { setBadge } from '@/lib/push'
import { keys, useAuth, useBootstrap, useLogout, useNotifications, useRole } from '@/lib/queries'
import { useQueryClient } from '@tanstack/react-query'
import { Login } from './Login'
import { NewAppointmentSheet, type NewAppointmentPreset } from './NewAppointmentSheet'
import { sidebarGroupsFor } from './menu'
import { StaffAvatar } from './pickers'

const roleLabel: Record<Role, string> = { owner: 'Administración', reception: 'Recepción', artist: 'Manicurista' }

const navFor = (role: Role) =>
  [
    { to: '/app', label: 'Hoy', icon: Home, exact: true },
    { to: '/app/agenda', label: 'Agenda', icon: CalendarDays },
    role !== 'artist' && { to: '/app/clientas', label: 'Clientas', icon: Users },
    role === 'owner' && { to: '/app/dinero', label: 'Dinero', icon: Wallet },
    role === 'reception' && { to: '/app/inventario', label: 'Caja', icon: ShoppingBag },
    role === 'artist' && { to: '/app/ganancias', label: 'Ganancias', icon: HandCoins },
    { to: '/app/mas', label: 'Más', icon: Menu },
  ].filter(Boolean) as { to: string; label: string; icon: typeof Home; exact?: boolean }[]

/** Lets any screen open the "new appointment" sheet (FAB, empty agenda slot, client page). */
const NewAppointmentCtx = createContext<(preset?: NewAppointmentPreset) => void>(() => {})
export const useNewAppointment = () => useContext(NewAppointmentCtx)

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    addEventListener('online', on)
    addEventListener('offline', off)
    return () => {
      removeEventListener('online', on)
      removeEventListener('offline', off)
    }
  }, [])
  return online
}

export function AppShell() {
  const auth = useAuth()
  if (auth.isPending)
    return (
      <div role="status" className="grid min-h-dvh place-items-center text-clay">
        <Spinner className="size-6" />
        <span className="sr-only">Cargando…</span>
      </div>
    )
  if (!auth.data?.user) return <Login setupNeeded={!!auth.data?.setupNeeded} demo={!!auth.data?.demo} />
  return <SignedIn demo={!!auth.data.demo} />
}

function SignedIn({ demo }: { demo: boolean }) {
  const pathname = useRouterState({ select: s => s.location.pathname })
  const online = useOnline()
  const bootstrap = useBootstrap()
  const { role, isManager, user } = useRole()
  const [preset, setPreset] = useState<NewAppointmentPreset | null>(null)
  const [bellOpen, setBellOpen] = useState(false)
  const isActive = (to: string, exact?: boolean) => (exact ? pathname === to || pathname === `${to}/` : pathname.startsWith(to))
  const nav = navFor(role)
  const me = bootstrap.data?.staff.find(s => s.id === user?.staffId) ?? null

  useEffect(() => {
    document.title = 'Alma · Agenda del spa'
  }, [])

  return (
    <NewAppointmentCtx.Provider value={p => setPreset(p ?? {})}>
      <div className="min-h-dvh md:pl-64">
        {!online && (
          <div role="status" className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-sm text-white">
            <WifiOff className="size-4" /> Sin conexión. Los cambios no se guardarán hasta que vuelva el internet.
          </div>
        )}

        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-nude/70 bg-cream md:flex">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-7 pb-4 [scrollbar-width:thin]">
            <Link to="/app" className="mb-6 px-3 text-clay" aria-label="Inicio">
              <AlmaLogo className="h-11 w-auto" />
            </Link>
            {isManager && (
              <button type="button" onClick={() => setPreset({})} className="mb-4 flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-clay font-semibold text-white transition-colors hover:bg-clay-dark">
                <Plus className="size-5" /> Nueva cita
              </button>
            )}
            <nav aria-label="Principal" className="flex flex-col gap-0.5">
              {nav
                .filter(n => n.to !== '/app/mas')
                .map(n => (
                  <Link key={n.to} to={n.to} className={cx('relative flex h-10 items-center rounded-full px-4 font-medium', isActive(n.to, n.exact) ? 'text-clay' : 'text-ink hover:bg-blush/60')}>
                    {isActive(n.to, n.exact) && <ActivePill />}
                    <span className="relative flex items-center gap-3">
                      <n.icon className="size-5" /> {n.label}
                    </span>
                  </Link>
                ))}
              <button type="button" onClick={() => setBellOpen(true)} className="flex h-10 items-center gap-3 rounded-full px-4 font-medium text-ink hover:bg-blush/60">
                <BellIcon /> Avisos
              </button>
            </nav>
            {sidebarGroupsFor(role, demo).map(g => (
              <nav key={g.label} aria-label={g.label} className="mt-4 flex flex-col gap-0.5">
                <p className="px-4 pb-1 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">{g.label}</p>
                {g.items.map(i => (
                  <Link key={i.to} to={i.to} className={cx('relative flex h-9 items-center rounded-full px-4 text-sm', isActive(i.to) ? 'font-semibold text-clay' : 'text-ink/85 hover:bg-blush/60')}>
                    {isActive(i.to) && <ActivePill />}
                    <span className="relative flex min-w-0 items-center gap-3">
                      <i.icon className="size-4 shrink-0" /> <span className="truncate">{i.label}</span>
                    </span>
                  </Link>
                ))}
              </nav>
            ))}
          </div>
          <div className="shrink-0 border-t border-nude/70 px-4 pt-3 pb-4">
            <div className="flex items-center gap-3 px-1">
              <StaffAvatar staff={me} size="sm" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="text-xs text-muted">{roleLabel[role]}</p>
              </div>
              <a href="/" target="_blank" rel="noopener" title="Ver la página de reservas" className="grid size-9 place-items-center rounded-full text-muted hover:bg-blush hover:text-ink">
                <ExternalLink className="size-4" />
                <span className="sr-only">Ver la página de reservas</span>
              </a>
            </div>
            <LogoutButton className="mt-3" />
          </div>
        </aside>

        {/* Phone: brand + bell */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-nude/50 bg-cream/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
          <Link to="/app" className="flex h-14 items-center text-clay" aria-label="Inicio">
            <AlmaLogo className="h-8 w-auto" tagline={false} />
          </Link>
          <button type="button" onClick={() => setBellOpen(true)} aria-label="Avisos" className="relative grid size-11 place-items-center rounded-full hover:bg-blush">
            <BellIcon />
          </button>
        </header>

        <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-32 md:px-8 md:pt-8 md:pb-12 lg:max-w-none lg:px-10 lg:pt-10 xl:px-14">
          <PageIn id={pathname}>
            <Outlet />
          </PageIn>
        </main>

        {isManager && (
          <m.button
            type="button"
            onClick={() => setPreset({})}
            aria-label="Nueva cita"
            disabled={!bootstrap.data}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, transition: { ...spring, delay: 0.25 } }}
            whileTap={{ scale: 0.9 }}
            className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-clay text-white shadow-lg shadow-clay/25 md:hidden"
          >
            <Plus className="size-7" />
          </m.button>
        )}
        <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-nude/70 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <ul className="mx-auto flex max-w-md">
            {nav.map(n => {
              const active = isActive(n.to, n.exact)
              return (
                <li key={n.to} className="flex-1">
                  <Link to={n.to} aria-current={active ? 'page' : undefined} className={cx('flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors', active ? 'text-clay' : 'text-muted')}>
                    <span className="relative grid h-7 w-14 place-items-center">
                      {active && <m.span layoutId="tab-active" className="absolute inset-0 rounded-full bg-blush" transition={spring} aria-hidden />}
                      <n.icon className={cx('relative size-6', active && 'stroke-[2.4]')} />
                    </span>
                    {n.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
      {bootstrap.data && isManager && <NewAppointmentSheet preset={preset} onClose={() => setPreset(null)} />}
      <NotificationCenter open={bellOpen} onClose={() => setBellOpen(false)} />
      <NotificationWatcher />
    </NewAppointmentCtx.Provider>
  )
}

/** Visible sign-out: at the bottom of the sidebar (desktop) and of the "Más" page (phone). */
export function LogoutButton({ className }: { className?: string }) {
  const { logout, loading } = useLogout()
  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      aria-busy={loading || undefined}
      className={cx('flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-danger ring-1 ring-danger/25 transition-colors hover:bg-danger/8 disabled:opacity-60', className)}
    >
      {loading ? <Spinner className="size-4" /> : <LogOut className="size-4" />}
      Cerrar sesión
    </button>
  )
}

/** Highlight of the current page in the sidebar: it slides from the old item to the new one. */
function ActivePill() {
  return <m.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-blush" transition={spring} aria-hidden />
}

function BellIcon() {
  const n = useNotifications()
  const unread = n.data?.unread ?? 0
  return (
    <span className="relative">
      <Bell className="size-5" />
      <AnimatePresence>
        {unread > 0 && (
          <m.span
            key="badge"
            initial={{ scale: 0 }}
            animate={{ scale: 1, transition: spring }}
            exit={{ scale: 0, transition: { duration: 0.15 } }}
            className="absolute -top-1.5 -right-2 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-clay px-1 text-[10px] leading-none font-bold text-white ring-2 ring-cream"
          >
            {unread > 9 ? '9+' : unread}
          </m.span>
        )}
      </AnimatePresence>
    </span>
  )
}

const relative = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'ahora'
  if (mins < 60) return `hace ${mins} min`
  if (mins < 24 * 60) return `hace ${Math.round(mins / 60)} h`
  return `${formatShortDate(iso)}, ${formatTime(iso)}`
}

const kindEmoji: Record<string, string> = { booking: '📅', payment: '💳', cancel: '✖️', stock: '📦', summary: '☀️', waitlist: '⏳', test: '🔔' }

/** The bell: latest notices for this person. Opening it marks them as read. */
function NotificationCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const n = useNotifications()
  const qc = useQueryClient()
  const navigate = useNavigate()
  useEffect(() => {
    if (!open || !n.data?.unread) return
    api('admin/notifications/read', { body: {} }).then(() => qc.invalidateQueries({ queryKey: keys.notifications }))
  }, [open, n.data?.unread, qc])
  return (
    <Sheet open={open} onClose={onClose} title="Avisos">
      {n.isPending ? (
        <div className="flex justify-center py-10 text-clay">
          <Spinner className="size-6" />
        </div>
      ) : !n.data?.items.length ? (
        <EmptyState title="Sin avisos todavía">Aquí llegan las nuevas reservas, cancelaciones y alertas de inventario.</EmptyState>
      ) : (
        <Stagger as="ul" className="flex flex-col gap-2">
          {n.data.items.map(i => (
            <StaggerItem as="li" key={i.id}>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  navigate({ to: i.url && i.url.startsWith('/app') ? i.url : '/app' })
                }}
                className={cx('flex w-full gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition-colors', i.unread ? 'bg-blush ring-clay/25' : 'bg-surface ring-nude/60 hover:bg-blush/40')}
              >
                <span aria-hidden className="mt-0.5 text-lg">
                  {kindEmoji[i.kind] ?? '🤎'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{i.title}</span>
                    <span className="shrink-0 text-xs text-muted">{relative(i.createdAt)}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-ink/80">{i.body}</span>
                </span>
              </button>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </Sheet>
  )
}

/**
 * While the app is open, a new notice also pops up as a toast (push notifications cover the
 * phone when the app is closed). Refreshes the agenda so the new booking is already there.
 */
function NotificationWatcher() {
  const n = useNotifications()
  const toast = useToast()
  const qc = useQueryClient()
  const seen = useRef<string | null>(null)
  useEffect(() => {
    const newest = n.data?.items[0]
    if (!newest) return
    if (seen.current && newest.id !== seen.current && newest.unread) {
      toast(`${newest.title} · ${newest.body}`, 'notice')
      qc.invalidateQueries({ queryKey: ['today'] })
      qc.invalidateQueries({ queryKey: ['calendar'] })
    }
    seen.current = newest.id
    setBadge(n.data?.unread ?? 0)
  }, [n.data, toast, qc])
  return null
}
