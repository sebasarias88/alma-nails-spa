import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, ConciergeBell, Crown } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api, errorMessage } from '@/lib/api'
import { keys } from '@/lib/queries'
import { ease, m, Stagger, StaggerItem } from '@/components/motion'
import { AlmaLogo } from '@/components/brand'
import { Button, cx, Field, Spinner, TextInput } from '@/components/ui'

/*
 * Login of the team app. It always fits the screen (no scroll), on the phone and on desktop:
 * a photo of Alma's work that takes the free space, and the content below it / next to it.
 * - Demo (DEMO_MODE=1): only the demo accounts, one tap to enter.
 * - Real spa: email and password, or the one-time owner setup the very first time.
 */

/** Demo accounts created by `pnpm demo` (only offered when the server runs with DEMO_MODE=1). */
const DEMO_PASSWORD = 'alma2026'
const DEMO_ROLES = [
  { email: 'admin@almanails.demo', name: 'Dueña', hint: 'Ve todo el negocio', icon: Crown },
  { email: 'recepcion@almanails.demo', name: 'Recepción', hint: 'Agenda, clientas y caja', icon: ConciergeBell },
]
const DEMO_ARTISTS = [
  { email: 'jaritza@almanails.demo', name: 'Jaritza', color: '#8e3b2e' },
  { email: 'valentina@almanails.demo', name: 'Valentina', color: '#c4834a' },
  { email: 'sofia@almanails.demo', name: 'Sofía', color: '#6f8f78' },
]

export function Login({ setupNeeded, demo }: { setupNeeded: boolean; demo: boolean }) {
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState<string | null>(null)

  async function signIn(body: Record<string, string>, key: string) {
    setError(null)
    setLoading(key)
    try {
      await api(setupNeeded ? 'auth/setup' : 'auth/login', { body })
      await qc.invalidateQueries({ queryKey: keys.auth })
    } catch (err) {
      setError(errorMessage(err))
      setLoading(null)
    }
  }

  const demoOnly = demo && !setupNeeded
  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-cream md:grid md:grid-cols-[1.05fr_1fr]">
      <Photo />
      <div className="flex shrink-0 flex-col justify-center px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-12 md:py-10">
        <Stagger className="mx-auto flex w-full max-w-sm flex-col" gap={0.06} delay={0.1}>
          <StaggerItem className="flex flex-col items-center text-center">
            <AlmaLogo className="h-10 w-auto text-clay md:hidden" tagline={false} />
            <AlmaLogo stacked className="hidden h-24 w-auto text-clay md:block" />
            <h1 className="mt-3 font-display text-[1.75rem] leading-tight font-medium md:mt-6 md:text-4xl">{setupNeeded ? 'Bienvenida' : demoOnly ? '¿Cómo quieres entrar?' : 'Hola de nuevo'}</h1>
            <p className="mt-1 text-sm text-muted">{demoOnly ? 'Demo con datos de prueba: cada rol ve lo suyo.' : setupNeeded ? 'Crea la cuenta de la administración.' : 'Ingreso del equipo de Alma'}</p>
          </StaggerItem>
          {demoOnly ? <DemoAccounts loading={loading} onPick={email => signIn({ email, password: DEMO_PASSWORD }, email)} /> : <LoginForm setupNeeded={setupNeeded} loading={loading} onSubmit={signIn} />}
          {error && (
            <p role="alert" className="mt-3 text-center text-sm text-danger">
              {error}
            </p>
          )}
        </Stagger>
      </div>
    </main>
  )
}

/** One of their designs: on the phone it fills the space above the content, on desktop the left half. */
function Photo() {
  return (
    <div className="relative min-h-0 flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] md:p-4 md:pr-0">
      <m.div
        className="relative size-full overflow-hidden rounded-t-[999px] rounded-b-[2rem] md:rounded-[2.5rem]"
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease }}
      >
        <img
          src="/images/work-burgundy-french-line-960.webp"
          srcSet="/images/work-burgundy-french-line-480.webp 480w, /images/work-burgundy-french-line-960.webp 960w"
          sizes="(min-width: 768px) 50vw, 100vw"
          width={960}
          height={1200}
          fetchPriority="high"
          alt="Uñas en francés con línea color vino, hechas en Alma Nails Spa"
          className="size-full object-cover object-[50%_62%]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-cocoa/70 via-cocoa/5 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white md:p-10">
          <p className="font-script text-3xl leading-none md:text-5xl">Desde el ser</p>
          <p className="mt-1 hidden max-w-xs text-white/85 md:mt-3 md:block md:text-lg">La agenda, la caja y el equipo de Alma en un solo lugar.</p>
        </div>
      </m.div>
    </div>
  )
}

function DemoAccounts({ loading, onPick }: { loading: string | null; onPick: (email: string) => void }) {
  return (
    <>
      <StaggerItem className="mt-5 flex flex-col gap-2 md:mt-8">
        {DEMO_ROLES.map(r => (
          <Tile key={r.email} loading={loading === r.email} disabled={!!loading} onClick={() => onPick(r.email)} className="flex items-center gap-3 px-3 py-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-clay">
              <r.icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-left leading-tight">
              <span className="block font-semibold">{r.name}</span>
              <span className="block text-sm text-muted">{r.hint}</span>
            </span>
          </Tile>
        ))}
      </StaggerItem>
      <StaggerItem className="mt-4">
        <p className="mb-2 text-center text-[11px] font-semibold tracking-[0.2em] text-muted uppercase">Manicuristas</p>
        <div className="grid grid-cols-3 gap-2">
          {DEMO_ARTISTS.map(a => (
            <Tile key={a.email} loading={loading === a.email} disabled={!!loading} onClick={() => onPick(a.email)} className="flex flex-col items-center gap-1.5 px-2 py-3" arrow={false}>
              <span className="grid size-10 place-items-center rounded-full font-display text-lg font-semibold text-white" style={{ background: a.color }} aria-hidden>
                {a.name.slice(0, 1)}
              </span>
              <span className="text-sm font-semibold">{a.name}</span>
            </Tile>
          ))}
        </div>
      </StaggerItem>
    </>
  )
}

function Tile({ children, loading, disabled, onClick, className, arrow = true }: { children: ReactNode; loading: boolean; disabled: boolean; onClick: () => void; className?: string; arrow?: boolean }) {
  return (
    <m.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={loading || undefined}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={cx('relative w-full rounded-2xl bg-surface ring-1 ring-nude/80 transition-[box-shadow,opacity] hover:shadow-lg hover:shadow-clay/10 hover:ring-clay/40', disabled && !loading && 'opacity-55', className)}
    >
      {children}
      {arrow && !loading && <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />}
      {loading && <Spinner className={cx('text-clay', arrow ? 'shrink-0' : 'absolute top-2 right-2')} />}
    </m.button>
  )
}

/** Real spa: email + password (or the owner's first account). */
function LoginForm({ setupNeeded, loading, onSubmit }: { setupNeeded: boolean; loading: string | null; onSubmit: (body: Record<string, string>, key: string) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  function submit(e: FormEvent) {
    e.preventDefault()
    onSubmit(setupNeeded ? { name, email, password } : { email, password }, 'form')
  }
  return (
    <StaggerItem>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-3 md:mt-8" noValidate>
        {setupNeeded && (
          <Field label="Tu nombre" htmlFor="name">
            <TextInput id="name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required />
          </Field>
        )}
        <Field label="Correo" htmlFor="email">
          <TextInput id="email" type="email" inputMode="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
        </Field>
        <Field label="Contraseña" htmlFor="password" hint={setupNeeded ? 'Mínimo 8 caracteres. Guárdala bien.' : undefined}>
          <TextInput id="password" type="password" autoComplete={setupNeeded ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" size="lg" block loading={loading === 'form'} className="mt-1">
          {setupNeeded ? 'Crear la cuenta' : 'Entrar'}
        </Button>
      </form>
    </StaggerItem>
  )
}
