import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, errorMessage } from '@/lib/api'
import { keys } from '@/lib/queries'
import { Stagger, StaggerItem } from '@/components/motion'
import { AlmaLogo } from '@/components/brand'
import { Button, cx, Field, TextInput } from '@/components/ui'

/** Demo accounts created by `pnpm demo` (only offered when the server runs with DEMO_MODE=1). */
const DEMO_ACCOUNTS = [
  { email: 'admin@almanails.demo', name: 'Dueña', hint: 'Ve todo: dinero, nómina, equipo' },
  { email: 'recepcion@almanails.demo', name: 'Recepción', hint: 'Agenda, clientas y caja' },
  { email: 'jaritza@almanails.demo', name: 'Jaritza', hint: 'Manicurista: solo su agenda' },
  { email: 'valentina@almanails.demo', name: 'Valentina', hint: 'Manicurista' },
  { email: 'sofia@almanails.demo', name: 'Sofía', hint: 'Manicurista (pedicure)' },
]
const DEMO_PASSWORD = 'alma2026'

/** Login for the whole team, or the one-time owner setup the very first time. */
export function Login({ setupNeeded, demo }: { setupNeeded: boolean; demo: boolean }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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

  function submit(e: FormEvent) {
    e.preventDefault()
    signIn(setupNeeded ? { name, email, password } : { email, password }, 'form')
  }

  return (
    <main className="min-h-dvh md:grid md:grid-cols-[1.1fr_1fr]">
      {/* The spa itself: the lit arches, on the left on desktop and as an arch on the phone */}
      <div className="relative px-6 pt-[max(1.5rem,env(safe-area-inset-top))] md:p-0">
        <img
          src="/images/spa-team-960.webp"
          srcSet="/images/spa-team-960.webp 960w, /images/spa-team-1600.webp 1600w"
          sizes="(min-width: 768px) 55vw, 90vw"
          width={960}
          height={642}
          fetchPriority="high"
          alt=""
          className="mx-auto h-[30dvh] w-full max-w-sm rounded-t-full rounded-b-[2rem] object-cover object-[60%_40%] md:sticky md:top-0 md:h-dvh md:max-w-none md:rounded-none"
        />
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-t from-cocoa/75 via-cocoa/10 to-transparent md:block" />
        <div aria-hidden className="absolute bottom-12 left-12 hidden text-white md:block">
          <p className="font-script text-5xl">Desde el ser</p>
          <p className="mt-2 max-w-sm text-lg text-white/85">La agenda, la caja y el equipo de Alma en un solo lugar.</p>
        </div>
      </div>
      <Stagger className="mx-auto flex w-full max-w-sm flex-col justify-center px-6 pt-8 pb-12 md:py-12" gap={0.07} delay={0.05}>
        <StaggerItem>
        <AlmaLogo stacked className="mx-auto h-32 w-auto text-clay" />
        <p className="mt-6 text-center text-sm tracking-[0.24em] text-muted uppercase">{setupNeeded ? 'Bienvenida' : 'Ingreso del equipo'}</p>
        </StaggerItem>

        {demo && !setupNeeded && (
          <StaggerItem>
          <section aria-labelledby="demo-title" className="mt-6 rounded-card bg-blush/70 p-4">
            <h2 id="demo-title" className="text-sm font-semibold">
              Entrar como…
            </h2>
            <p className="text-xs text-muted">Cuentas de demostración. Cada rol ve cosas distintas.</p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((a, i) => (
                <li key={a.email} className={cx(i === 0 && 'col-span-2')}>
                  <button
                    type="button"
                    disabled={!!loading}
                    onClick={() => signIn({ email: a.email, password: DEMO_PASSWORD }, a.email)}
                    className="relative flex w-full flex-col items-start rounded-2xl bg-surface px-3 py-2.5 text-left ring-1 ring-nude transition-colors hover:ring-clay disabled:opacity-60"
                  >
                    <span className="font-semibold">{a.name}</span>
                    <span className="text-xs text-muted">{a.hint}</span>
                    {loading === a.email && <span className="absolute top-3 right-3 size-4 animate-spin rounded-full border-2 border-clay border-r-transparent" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          </StaggerItem>
        )}

        <StaggerItem>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
          {setupNeeded && (
            <>
              <p className="rounded-2xl bg-blush px-4 py-3 text-sm">Primera vez: crea la cuenta de la administración. Después, desde Más → Equipo, das acceso a cada persona.</p>
              <Field label="Tu nombre" htmlFor="name">
                <TextInput id="name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required />
              </Field>
            </>
          )}
          <Field label="Correo" htmlFor="email">
            <TextInput id="email" type="email" inputMode="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
          </Field>
          <Field label="Contraseña" htmlFor="password" hint={setupNeeded ? 'Mínimo 8 caracteres. Guárdala bien.' : undefined}>
            <TextInput id="password" type="password" autoComplete={setupNeeded ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} required />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" block loading={loading === 'form'} disabled={!!loading && loading !== 'form'} className="mt-2">
            {setupNeeded ? 'Crear la cuenta' : 'Entrar'}
          </Button>
        </form>
        </StaggerItem>
      </Stagger>
    </main>
  )
}
