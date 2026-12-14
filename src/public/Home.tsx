import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, CalendarPlus, Check, ChevronLeft, ChevronRight, AtSign, MessageCircle, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { capitalize, dayToIso, formatDuration, formatLongDate, formatMoney, formatTime } from '@shared/format'
import { whatsappUrl } from '@shared/messages'
import { addMonths, monthDays, todayLocal, weekday } from '@shared/time'
import type { GalleryItem, PublicAppointment, PublicCatalog, PublicStaff, Service } from '@shared/types'
import { api, errorMessage } from '@/lib/api'
import { Button, cx, ErrorBox, Field, Skeleton, TextArea, TextInput } from '@/components/ui'
import { downloadIcs } from './ics'
import { photoSrcSet, photoUrl } from '@shared/media'
import { observeSections, track } from './track'
import { DesktopNav, Hero, MobileNav, ServicesSection, SpaceSection, TeamSection, VisitSection } from './sections'
import { AlmaLogo, AlmaMark } from '@/components/brand'
import { formatPhone } from '@shared/phone'
import { BirthdayField, completeBirthday } from '@/components/BirthdayField'
import { PaymentAccounts } from './PaymentAccounts'
import { Turnstile } from './Turnstile'
import { WaitlistSheet } from './WaitlistSheet'
import { OnlinePayCard } from './OnlinePay'
import { FloatingWhatsApp } from './FloatingWhatsApp'
import { AnimatePresence, duration, ease, easeIn, m, Pop, Reveal, Swap } from '@/components/motion'

const useCatalog = () => useQuery({ queryKey: ['public-catalog'], queryFn: () => api<PublicCatalog>('public/catalog'), staleTime: 60_000 })

export function Home() {
  const catalog = useCatalog()
  const [booking, setBooking] = useState<{ ids: string[]; staffId: string | null } | null>(null)
  const book = (ids: string[] = [], staffId: string | null = null) => setBooking({ ids, staffId })

  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.body.style.overflow = booking ? 'hidden' : ''
    if (booking) track('booking_open')
  }, [booking])

  useEffect(() => {
    track('page_view')
  }, [])

  // Sections are observed once the catalog (and therefore every section) is on screen.
  useEffect(() => {
    if (!catalog.data || !rootRef.current) return
    return observeSections(rootRef.current)
  }, [catalog.data])

  const c = catalog.data
  return (
    <div ref={rootRef} id="top" className="min-h-dvh bg-cream">
      <MobileNav catalog={c} onBook={() => book()} />
      <DesktopNav catalog={c} onBook={() => book()} />
      <Hero catalog={c} onBook={() => book()} />

      <main className="mx-auto flex max-w-5xl flex-col gap-20 px-6 pb-20 lg:max-w-7xl lg:gap-32 lg:px-10 lg:pb-32">
        {c ? c.gallery.length > 0 && <Gallery items={c.gallery} instagram={c.business.instagram} onBook={sid => book(sid ? [sid] : [])} /> : <Skeleton className="h-80" />}

        {catalog.isError ? (
          <ErrorBox message="No pudimos cargar los servicios." onRetry={() => catalog.refetch()} />
        ) : (
          <ServicesSection catalog={c} loading={catalog.isPending} onBook={sid => book(sid ? [sid] : [])} />
        )}

        {c && <TeamSection catalog={c} onBook={staffId => book([], staffId)} />}

        <SpaceSection />

        {c && <VisitSection catalog={c} />}

        {c?.policies && (
          <Reveal aria-labelledby="policies-title" className="rounded-[2rem] bg-blush/70 p-6 md:p-10 lg:hidden">
            <h2 id="policies-title" className="font-display text-3xl font-medium">
              Antes de tu cita
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-line md:text-base">{c.policies}</p>
          </Reveal>
        )}
      </main>

      <footer className="relative overflow-hidden bg-cocoa text-white/80">
        <AlmaMark className="pointer-events-none absolute -right-16 -bottom-24 size-[26rem] text-white/[0.04]" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-6 pt-14 pb-10 md:grid-cols-[1.4fr_1fr_1fr] lg:gap-16 lg:px-10 lg:pt-20">
          <div>
            <AlmaLogo className="h-14 w-auto text-cream" />
            <p className="mt-5 max-w-sm text-[17px] leading-relaxed">{c?.business.tagline ?? 'Elegancia que se nota en tus manos'} 🤎</p>
            <button
              type="button"
              onClick={() => book()}
              disabled={!c}
              className="mt-7 inline-flex h-13 items-center gap-2 rounded-full bg-cream px-7 font-semibold text-cocoa transition-colors hover:bg-blush disabled:opacity-60"
            >
              <CalendarPlus className="size-5" /> Reservar mi cita
            </button>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-white/55 uppercase">Explora</p>
            <ul className="mt-5 flex flex-col gap-3 text-[15px]">
              {[
                ['#trabajos', 'Nuestros trabajos'],
                ['#servicios', 'Servicios y precios'],
                ['#equipo', 'Nuestro equipo'],
                ['#espacio', 'El spa'],
                ['#ubicacion', 'Horario y ubicación'],
              ].map(([href, label]) => (
                <li key={href}>
                  <a href={href} className="hover:text-white">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-white/55 uppercase">Contacto</p>
            {c && (
              <ul className="mt-5 flex flex-col gap-3 text-[15px]">
                <li>
                  <a href={whatsappUrl(c.business.whatsapp)} onClick={() => track('whatsapp', 'pie')} target="_blank" rel="noopener" className="inline-flex items-center gap-2 hover:text-white">
                    <MessageCircle className="size-4" /> {formatPhone(c.business.whatsapp)}
                  </a>
                </li>
                <li>
                  <a href={`https://instagram.com/${c.business.instagram}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 hover:text-white">
                    <AtSign className="size-4" /> @{c.business.instagram}
                  </a>
                </li>
                <li className="leading-relaxed">
                  {c.business.address?.trim() && <span className="block">{c.business.address}</span>}
                  {c.business.city}
                </li>
              </ul>
            )}
          </div>
        </div>
        <div className="relative mx-auto flex max-w-7xl flex-col gap-1 border-t border-white/15 px-6 py-6 text-sm text-white/55 sm:flex-row sm:justify-between lg:px-10">
          <span>
            © {new Date().getFullYear()} {c?.business.name ?? 'Alma Nails Spa'} · Desde el ser
          </span>
          <a href="/app" className="hover:text-white">
            Ingreso del equipo
          </a>
        </div>
      </footer>

      <FloatingWhatsApp catalog={c} hidden={!!booking} />
      <AnimatePresence>{booking && c && <BookingFlow key="booking" catalog={c} initial={booking.ids} initialStaff={booking.staffId} onClose={() => setBooking(null)} />}</AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------- gallery

/** Photos shown on desktop before the Instagram tile: one big + three (two rows of the 4-column grid). */
const DESKTOP_PHOTOS = 4

function Gallery({ items: gallery, onBook, instagram }: { items: GalleryItem[]; onBook: (serviceId: string | null) => void; instagram: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const photo = open == null ? null : gallery[open]
  useEffect(() => {
    if (open == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') setOpen(i => (i == null ? i : (i + 1) % gallery.length))
      if (e.key === 'ArrowLeft') setOpen(i => (i == null ? i : (i - 1 + gallery.length) % gallery.length))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, gallery.length])
  return (
    <Reveal id="trabajos" aria-labelledby="gallery-title" data-track="trabajos" className="scroll-mt-24">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="font-script text-3xl text-caramel">Hecho en Alma</p>
          <h2 id="gallery-title" className="font-display text-4xl font-medium lg:text-6xl">
            Nuestros trabajos
          </h2>
          <p className="mt-3 hidden text-[17px] text-muted lg:block">Toca una foto para verla en grande y reservar algo parecido.</p>
        </div>
        <a href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noopener" className="shrink-0 text-sm font-semibold text-clay underline">
          Ver más en Instagram
        </a>
      </div>
      <ul className="-mx-6 mt-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:mt-10 lg:grid-cols-4 lg:gap-4">
        {gallery.map((g, i) => (
          <li key={g.id} className={cx('w-[68%] shrink-0 snap-start sm:w-[42%] md:w-auto', i === 0 && 'lg:col-span-2 lg:row-span-2', i >= DESKTOP_PHOTOS && 'lg:hidden')}>
            <button
              type="button"
              onClick={() => (setOpen(i), track('gallery_open', g.id))}
              className="group block w-full overflow-hidden rounded-card"
              aria-label={`Ver foto${g.caption ? `: ${g.caption}` : ''}`}
            >
              <img
                src={photoUrl(g.key, 'thumb')}
                srcSet={photoSrcSet(g.key)}
                sizes={i === 0 ? '(min-width: 1024px) 620px, (min-width: 768px) 320px, 68vw' : '(min-width: 1024px) 300px, (min-width: 768px) 320px, 68vw'}
                width={480}
                height={600}
                loading="lazy"
                alt={g.caption ?? 'Trabajo de Alma Nails Spa'}
                className={cx('aspect-[4/5] w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]', i === 0 && 'lg:h-full')}
              />
            </button>
          </li>
        ))}
        {/* Desktop: a short selection, the rest on Instagram */}
        {gallery.length > DESKTOP_PHOTOS && (
          <li className="hidden lg:block">
            <a href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noopener" className="group relative block aspect-[4/5] overflow-hidden rounded-card">
              <img src={photoUrl(gallery[DESKTOP_PHOTOS].key, 'thumb')} alt="" loading="lazy" className="size-full scale-110 object-cover blur-[2px] transition-transform duration-500 motion-safe:group-hover:scale-[1.15]" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-clay-dark/75 p-6 text-center text-white">
                <span className="font-display text-4xl font-semibold">+{gallery.length - DESKTOP_PHOTOS}</span>
                <span className="text-[15px] font-semibold">Ver más diseños en Instagram</span>
                <span className="text-sm text-white/75">@{instagram}</span>
              </span>
            </a>
          </li>
        )}
      </ul>
      <AnimatePresence>
      {photo && (
        <m.div
          key="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: duration.fast } }}
          role="dialog"
          aria-modal
          aria-label={photo.caption ?? 'Foto'}
          className="fixed inset-0 z-50 flex flex-col bg-ink/90 p-4 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setOpen(null)}
        >
          <div className="flex justify-end">
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(null)} className="grid size-11 place-items-center rounded-full bg-white/10 text-white">
              <X className="size-6" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => setOpen((open! - 1 + gallery.length) % gallery.length)}
              className="absolute left-0 z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white"
            >
              <ChevronLeft className="size-6" />
            </button>
            <AnimatePresence mode="popLayout" initial={false}>
              <m.img
                key={photo.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98, transition: { duration: duration.fast } }}
                src={photoUrl(photo.key, 'full')}
                alt={photo.caption ?? 'Trabajo de Alma Nails Spa'}
                className="max-h-full max-w-full rounded-card object-contain"
              />
            </AnimatePresence>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={() => setOpen((open! + 1) % gallery.length)}
              className="absolute right-0 z-10 grid size-11 place-items-center rounded-full bg-white/10 text-white"
            >
              <ChevronRight className="size-6" />
            </button>
          </div>
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 pt-4 pb-[env(safe-area-inset-bottom)] text-center">
            {photo.caption && <p className="text-white/85">{photo.caption}</p>}
            <Button
              size="lg"
              block
              icon={<CalendarPlus className="size-5" />}
              onClick={() => {
                setOpen(null)
                onBook(photo.serviceId)
              }}
            >
              Quiero algo así
            </Button>
          </div>
        </m.div>
      )}
      </AnimatePresence>
    </Reveal>
  )
}

// ---------------------------------------------------------------- booking flow

type Step = 'services' | 'staff' | 'day' | 'time' | 'details' | 'done'
const stepLabel: Record<Exclude<Step, 'done'>, string> = { services: 'Servicios', staff: 'Manicurista', day: 'Día', time: 'Hora', details: 'Tus datos' }

function BookingFlow({ catalog, initial, initialStaff, onClose }: { catalog: PublicCatalog; initial: string[]; initialStaff: string | null; onClose: () => void }) {
  const hasTeam = catalog.staff.length > 1
  const [step, setStep] = useState<Step>(initial.length ? (hasTeam ? 'staff' : 'day') : 'services')
  const [staffId, setStaffId] = useState<string | null>(initialStaff)
  useEffect(() => {
    if (initial.length) track('booking_services', initial.join(','))
  }, [initial])
  const [ids, setIds] = useState<string[]>(initial)
  const [day, setDay] = useState<string | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [result, setResult] = useState<PublicAppointment | null>(null)

  const services = useMemo(() => ids.map(id => catalog.services.find(s => s.id === id)).filter((s): s is Service => !!s), [ids, catalog])
  const duration = services.reduce((s, x) => s + x.durationMin, 0)
  const total = services.some(s => s.price == null) ? null : services.reduce((s, x) => s + (x.price ?? 0), 0)
  const steps: Step[] = hasTeam ? ['services', 'staff', 'day', 'time', 'details'] : ['services', 'day', 'time', 'details']
  const staff = catalog.staff.find(x => x.id === staffId) ?? null
  const idx = steps.indexOf(step)
  const back = () => (idx > 0 ? setStep(steps[idx - 1]) : onClose())

  return (
    <m.div
      role="dialog"
      aria-modal
      aria-label="Reservar cita"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: easeIn } }}
      className="fixed inset-0 z-50 flex flex-col bg-cream lg:items-center lg:justify-center lg:bg-ink/45 lg:p-8 lg:backdrop-blur-sm"
    >
      <m.div
        initial={{ y: 28, scale: 0.985 }}
        animate={{ y: 0, scale: 1, transition: { duration: 0.4, ease } }}
        exit={{ y: 20, scale: 0.99, transition: { duration: 0.2, ease: easeIn } }}
        className="flex min-h-0 flex-1 flex-col lg:h-[min(52rem,100%)] lg:w-full lg:max-w-5xl lg:flex-none lg:flex-row lg:overflow-hidden lg:rounded-[2rem] lg:bg-cream lg:shadow-2xl"
      >
        {/* Desktop: the booking so far, always in view */}
        <aside className="hidden w-80 shrink-0 flex-col bg-blush/60 p-8 lg:flex" aria-label="Tu cita">
          <AlmaLogo stacked className="h-24 w-auto self-start text-clay" />
          <p className="mt-10 text-xs font-semibold tracking-[0.2em] text-muted uppercase">Tu cita</p>
          <dl className="mt-4 flex flex-col gap-5 text-[15px]">
            <div>
              <dt className="text-sm text-muted">Servicios</dt>
              <dd className="mt-1 font-semibold">{services.length ? services.map(sv => sv.name).join(' + ') : 'Sin elegir'}</dd>
            </div>
            {hasTeam && (
              <div>
                <dt className="text-sm text-muted">Con</dt>
                <dd className="mt-1 font-semibold">{staff ? staff.name : step === 'services' || step === 'staff' ? '—' : 'La que esté libre'}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-muted">Día</dt>
              <dd className="mt-1 font-semibold">{day ? capitalize(formatLongDate(dayToIso(day))) : '—'}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Hora</dt>
              <dd className="mt-1 font-semibold">{time ? formatTime(time) : '—'}</dd>
            </div>
            {services.length > 0 && (
              <div>
                <dt className="text-sm text-muted">Total aproximado</dt>
                <dd className="mt-1 font-semibold">
                  {formatMoney(total)} <span className="font-normal text-muted">· {formatDuration(duration)}</span>
                </dd>
              </div>
            )}
          </dl>
          <ol className="mt-auto flex flex-col gap-2 text-sm">
            {steps.map(s => stepLabel[s as Exclude<Step, 'done'>]).map((label, i) => (
              <li key={label} className={cx('flex items-center gap-2.5', step === 'done' || i < idx ? 'text-ink' : i === idx ? 'font-semibold text-clay' : 'text-muted')}>
                <span
                  className={cx(
                    'grid size-6 place-items-center rounded-full text-xs font-semibold',
                    step === 'done' || i < idx ? 'bg-clay text-white' : i === idx ? 'ring-2 ring-clay' : 'ring-1 ring-nude',
                  )}
                >
                  {step === 'done' || i < idx ? <Check className="size-3.5" /> : i + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </aside>
        <div className="relative flex min-h-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
            {step !== 'done' ? (
              <button type="button" onClick={back} className="flex h-10 items-center gap-1 rounded-full px-3 font-semibold text-clay" aria-label={idx > 0 ? 'Atrás' : 'Cerrar'}>
                <ArrowLeft className="size-5" /> {idx > 0 ? 'Atrás' : ''}
              </button>
            ) : (
              <span />
            )}
            <AlmaLogo className="h-7 w-auto text-clay lg:invisible" tagline={false} />
            <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-10 place-items-center rounded-full hover:bg-blush">
              <X className="size-5" />
            </button>
          </header>
          {step !== 'done' && (
            <div className="mx-auto flex w-full max-w-xl gap-1.5 px-5 pb-3" aria-hidden>
              {steps.map((s, i) => (
                <span key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-nude">
                  <m.span className="block h-full origin-left rounded-full bg-clay" initial={false} animate={{ scaleX: i <= idx ? 1 : 0 }} transition={{ duration: 0.35, ease }} />
                </span>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            <Swap id={step} order={step === 'done' ? steps.length : idx} className="mx-auto w-full max-w-xl px-5 pt-2 pb-36">
              {step === 'services' && <ServicesStep catalog={catalog} ids={ids} setIds={setIds} />}
              {step === 'staff' && (
                <StaffStep
                  catalog={catalog}
                  ids={ids}
                  staffId={staffId}
                  setStaffId={id => {
                    setStaffId(id)
                    setDay(null)
                    setTime(null)
                    setStep('day')
                  }}
                />
              )}
              {step === 'day' && <DayStep ids={ids} staffId={staffId} day={day} setDay={d => (track('booking_day', d), setDay(d), setTime(null), setStep('time'))} />}
              {step === 'time' && day && <TimeStep ids={ids} staffId={staffId} day={day} time={time} setTime={t => (track('booking_time'), setTime(t), setStep('details'))} />}
              {step === 'details' && time && (
                <DetailsStep
                  catalog={catalog}
                  ids={ids}
                  staffId={staffId}
                  staffName={staff?.name ?? null}
                  time={time}
                  services={services}
                  total={total}
                  duration={duration}
                  onDone={r => {
                    track('booking_done', ids.join(','))
                    setResult(r)
                    setStep('done')
                  }}
                  onTaken={() => setStep('time')}
                />
              )}
              {step === 'done' && result && <DoneStep a={result} onClose={onClose} />}
            </Swap>
          </div>
          {step === 'services' && (
            <footer className="fixed inset-x-0 bottom-0 lg:absolute border-t border-nude/70 bg-cream/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
              <div className="mx-auto flex max-w-xl items-center gap-4">
                <p className="flex-1 text-sm">
                  {services.length ? (
                    <>
                      <strong className="text-base">{formatMoney(total)}</strong>
                      <span className="block text-muted">{formatDuration(duration)} aprox.</span>
                    </>
                  ) : (
                    <span className="text-muted">Elige uno o varios servicios</span>
                  )}
                </p>
                <Button size="lg" disabled={!services.some(s => s.kind === 'service')} onClick={() => (track('booking_services', ids.join(',')), setStep(steps[1]))}>
                  Continuar
                </Button>
              </div>
            </footer>
          )}
        </div>
      </m.div>
    </m.div>
  )
}

function StepTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-display text-4xl leading-tight font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-muted">{hint}</p>}
    </div>
  )
}

function ServicesStep({ catalog, ids, setIds }: { catalog: PublicCatalog; ids: string[]; setIds: (v: string[]) => void }) {
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])
  return (
    <>
      <StepTitle title="¿Qué te vas a hacer?" hint="Puedes elegir varios, por ejemplo manos + pies." />
      {catalog.categories.map(cat => (
        <div key={cat.id} className="mb-6">
          <h3 className="mb-2 text-sm font-semibold tracking-[0.2em] text-muted uppercase">{cat.name}</h3>
          <div className="flex flex-col gap-2">
            {catalog.services
              .filter(s => s.categoryId === cat.id)
              .map(s => {
                const on = ids.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(s.id)}
                    className={cx('flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left ring-1 transition-colors', on ? 'bg-blush ring-2 ring-clay' : 'bg-surface ring-nude')}
                  >
                    <span className={cx('grid size-6 shrink-0 place-items-center rounded-full ring-1', on ? 'bg-clay text-white ring-clay' : 'ring-nude')}>{on && <Check className="size-4" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{s.name}</span>
                      <span className="block text-sm text-muted">{formatDuration(s.durationMin)} aprox.</span>
                    </span>
                    <span className={cx('shrink-0 font-semibold tabular-nums', s.price == null && 'text-sm font-medium text-muted')}>{formatMoney(s.price)}</span>
                  </button>
                )
              })}
          </div>
        </div>
      ))}
    </>
  )
}

function StaffStep({ catalog, ids, staffId, setStaffId }: { catalog: PublicCatalog; ids: string[]; staffId: string | null; setStaffId: (id: string | null) => void }) {
  const can = (s: PublicStaff) => !s.serviceIds.length || ids.every(id => s.serviceIds.includes(id))
  const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
  return (
    <>
      <StepTitle title="¿Con quién?" hint="Si tienes tu manicurista favorita, elígela. Si no, te damos más horarios con la que esté libre." />
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setStaffId(null)}
          className={cx('flex items-center gap-4 rounded-2xl px-4 py-4 text-left ring-1 transition-colors', staffId === null ? 'bg-blush ring-2 ring-clay' : 'bg-surface ring-nude hover:bg-blush/40')}
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-clay text-white">
            <AlmaMark className="size-8" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold">La que esté libre</span>
            <span className="block text-sm text-muted">Más horarios disponibles · recomendado</span>
          </span>
          {staffId === null && <Check className="size-5 shrink-0 text-clay" />}
        </button>
        {catalog.staff.map(s => {
          const ok = can(s)
          return (
            <button
              key={s.id}
              type="button"
              disabled={!ok}
              onClick={() => setStaffId(s.id)}
              className={cx('flex items-center gap-4 rounded-2xl px-4 py-4 text-left ring-1 transition-colors', staffId === s.id ? 'bg-blush ring-2 ring-clay' : 'bg-surface ring-nude hover:bg-blush/40', !ok && 'opacity-45')}
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-full font-display text-2xl text-white italic" style={{ background: s.color }} aria-hidden>
                {s.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold">{s.name}</span>
                <span className="block text-sm text-muted">{ok ? s.title : 'No hace alguno de los servicios que elegiste'}</span>
                {ok && <span className="mt-0.5 block text-xs text-muted">Atiende {[1, 2, 3, 4, 5, 6, 0].filter(d => s.workDays.includes(d)).map(d => days[d]).join(', ')}</span>}
              </span>
              {staffId === s.id && <Check className="size-5 shrink-0 text-clay" />}
            </button>
          )
        })}
      </div>
    </>
  )
}

function DayStep({ ids, staffId, day, setDay }: { ids: string[]; staffId: string | null; day: string | null; setDay: (d: string) => void }) {
  const today = todayLocal()
  const [month, setMonth] = useState((day ?? today).slice(0, 7))
  const [waitMode, setWaitMode] = useState(false)
  const [waitDay, setWaitDay] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['public-month', month, ids.join(','), staffId ?? ''],
    queryFn: () => api<{ first: string; last: string; days: Record<string, number>; full: string[] }>(`public/month?month=${month}&services=${ids.join(',')}${staffId ? `&staff=${staffId}` : ''}`),
  })
  const full = new Set(q.data?.full ?? [])
  const days = monthDays(month)
  const lead = (weekday(days[0]) + 6) % 7
  const canPrev = month > today.slice(0, 7)
  const canNext = q.data ? `${addMonths(month, 1)}-01` <= q.data.last : true
  const label = capitalize(new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date(dayToIso(`${month}-15`))))
  const anyFree = q.data && Object.values(q.data.days).some(n => n > 0)

  return (
    <>
      <StepTitle title="Elige el día" hint={waitMode ? 'Toca el día lleno que quieres (los de borde punteado).' : 'Solo se pueden tocar los días con espacio.'} />
      <div className="rounded-card bg-surface p-4 ring-1 ring-nude/60">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Mes anterior"
            disabled={!canPrev}
            onClick={() => setMonth(addMonths(month, -1))}
            className="grid size-10 place-items-center rounded-full hover:bg-blush disabled:opacity-30"
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-semibold">{label}</p>
          <button
            type="button"
            aria-label="Mes siguiente"
            disabled={!canNext}
            onClick={() => setMonth(addMonths(month, 1))}
            className="grid size-10 place-items-center rounded-full hover:bg-blush disabled:opacity-30"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 pb-1 text-center text-xs font-semibold text-muted">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1" aria-busy={q.isPending || undefined}>
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {days.map(d => {
            const free = q.data?.days[d] ?? 0
            const waitable = waitMode && !free && full.has(d)
            const disabled = q.isPending || (!free && !waitable)
            return (
              <button
                key={d}
                type="button"
                disabled={disabled}
                onClick={() => (waitable ? setWaitDay(d) : setDay(d))}
                aria-label={`${formatLongDate(dayToIso(d))}${free ? '' : waitable ? ', lleno: anotarme en lista de espera' : ', sin espacio'}`}
                className={cx(
                  'grid aspect-square place-items-center rounded-full text-[15px] font-semibold transition-colors',
                  q.isPending && 'motion-safe:animate-pulse',
                  d === day
                    ? 'bg-clay text-white'
                    : free
                      ? 'bg-blush text-clay hover:bg-nude'
                      : waitable
                        ? 'text-clay outline-[1.5px] -outline-offset-4 outline-clay/60 outline-dashed hover:bg-blush/60'
                        : 'text-muted/45',
                )}
              >
                {Number(d.slice(8))}
              </button>
            )
          })}
        </div>
      </div>
      {q.isError && <p className="mt-3 text-sm text-danger">{errorMessage(q.error)}</p>}
      {q.data && !anyFree && <p className="mt-4 rounded-2xl bg-blush px-4 py-3 text-sm">Este mes ya no hay espacios para ese servicio. Mira el mes siguiente o anótate en la lista de espera.</p>}
      {q.data && full.size > 0 && (
        <button
          type="button"
          onClick={() => setWaitMode(v => !v)}
          aria-pressed={waitMode}
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 text-left text-sm ring-1 ring-nude/60 hover:bg-blush/40"
        >
          <span>
            <span className="block font-semibold">{waitMode ? 'Elige el día lleno en el calendario' : '¿El día que quieres está lleno?'}</span>
            <span className="block text-muted">{waitMode ? 'Toca aquí para volver a ver solo los días con espacio.' : 'Anótate en la lista de espera y te avisamos si se libera.'}</span>
          </span>
          <ChevronRight className={cx('size-5 shrink-0 text-clay transition-transform', waitMode && 'rotate-90')} />
        </button>
      )}
      {waitDay && <WaitlistSheet day={waitDay} serviceIds={ids} onClose={() => (setWaitDay(null), setWaitMode(false))} />}
    </>
  )
}

function TimeStep({ ids, staffId, day, time, setTime }: { ids: string[]; staffId: string | null; day: string; time: string | null; setTime: (t: string) => void }) {
  const q = useQuery({ queryKey: ['public-slots', day, ids.join(','), staffId ?? ''], queryFn: () => api<{ slots: string[] }>(`public/slots?day=${day}&services=${ids.join(',')}${staffId ? `&staff=${staffId}` : ''}`) })
  const groups = useMemo(() => {
    const s = q.data?.slots ?? []
    const hour = (iso: string) => Number(new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', hour12: false }).format(new Date(iso)))
    return [
      { label: 'Mañana', list: s.filter(x => hour(x) < 12) },
      { label: 'Tarde', list: s.filter(x => hour(x) >= 12) },
    ].filter(g => g.list.length)
  }, [q.data])
  return (
    <>
      <StepTitle title="Elige la hora" hint={capitalize(formatLongDate(dayToIso(day)))} />
      {q.isPending ? (
        <div role="status" className="grid grid-cols-3 gap-2">
          <span className="sr-only">Cargando horas…</span>
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-full" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorBox message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : groups.length ? (
        groups.map(g => (
          <div key={g.label} className="mb-5">
            <p className="mb-2 text-sm font-semibold text-muted">{g.label}</p>
            <div className="grid grid-cols-3 gap-2">
              {g.list.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTime(s)}
                  className={cx('h-12 rounded-full text-[15px] font-semibold ring-1', time === s ? 'bg-clay text-white ring-clay' : 'bg-surface ring-nude hover:bg-blush')}
                >
                  {formatTime(s)}
                </button>
              ))}
            </div>
          </div>
        ))
      ) : (
        <p className="rounded-2xl bg-blush px-4 py-3 text-sm">Este día se acaba de llenar. Vuelve atrás y elige otro.</p>
      )}
    </>
  )
}

function DetailsStep({
  catalog,
  ids,
  staffId,
  staffName,
  time,
  services,
  total,
  duration,
  onDone,
  onTaken,
}: {
  catalog: PublicCatalog
  ids: string[]
  staffId: string | null
  staffName: string | null
  time: string
  services: Service[]
  total: number | null
  duration: number
  onDone: (a: PublicAppointment) => void
  onTaken: () => void
}) {
  const [name, setName] = useState(() => localStorage.getItem('alma-name') ?? '')
  const [phone, setPhone] = useState(() => localStorage.getItem('alma-phone') ?? '')
  const [birthday, setBirthday] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [website, setWebsite] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const onToken = useCallback((t: string | null) => setToken(t), [])
  const needsTurnstile = !!catalog.turnstileSiteKey

  async function submit() {
    setError(null)
    setLoading(true)
    try {
      const a = await api<PublicAppointment>('public/book', { body: { serviceIds: ids, staffId, startsAt: time, name, phone, birthday: completeBirthday(birthday), note, turnstileToken: token, website } })
      try {
        localStorage.setItem('alma-name', name)
        localStorage.setItem('alma-phone', phone)
      } catch {
        // Private mode: remembering the name is only a convenience.
      }
      onDone(a)
    } catch (e) {
      const msg = errorMessage(e)
      setError(msg)
      setLoading(false)
      if (msg.includes('ocuparse')) setTimeout(onTaken, 1800)
    }
  }

  return (
    <>
      <StepTitle title="Tus datos" />
      <div className="mb-5 rounded-card bg-surface p-4 ring-1 ring-nude/60">
        <p className="font-semibold">
          {capitalize(formatLongDate(time))}, {formatTime(time)}
        </p>
        <p className="text-sm text-muted">
          {services.map(s => s.name).join(' + ')} · {formatDuration(duration)}
          {staffName ? ` · con ${staffName}` : ''}
        </p>
        <p className="mt-1 font-semibold">{formatMoney(total)}</p>
      </div>
      <div className="flex flex-col gap-4">
        <Field label="Tu nombre" htmlFor="bk-name">
          <TextInput id="bk-name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
        </Field>
        <Field label="Tu WhatsApp" htmlFor="bk-phone" hint="Por aquí te confirmamos tu cita.">
          <TextInput id="bk-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="300 123 4567" value={phone} onChange={e => setPhone(e.target.value)} />
        </Field>
        <Field label="Tu cumpleaños (opcional)" htmlFor="bk-bday" hint="Para tenerte un detalle ese día 🎂">
          <BirthdayField id="bk-bday" value={birthday} onChange={setBirthday} />
        </Field>
        <Field label="¿Algo que debamos saber? (opcional)" htmlFor="bk-note">
          <TextArea id="bk-note" value={note} onChange={e => setNote(e.target.value)} placeholder="Ej.: quiero un diseño como el de una foto de Instagram" />
        </Field>
        {/* Honeypot: invisible for people, bots fill it. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          value={website}
          onChange={e => setWebsite(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        {catalog.policies && (
          <label className="flex items-start gap-3 rounded-2xl bg-blush/70 px-4 py-3 text-sm">
            <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} className="mt-0.5 size-5 accent-clay" />
            <span>
              Leí las políticas: <span className="whitespace-pre-line text-muted">{catalog.policies}</span>
            </span>
          </label>
        )}
        {catalog.onlinePayments ? (
          <p className="text-sm text-muted">Al separarla puedes pagar en línea el abono o la cita completa (Nequi, PSE o tarjeta).</p>
        ) : (
          catalog.deposits.enabled && <p className="text-sm text-muted">Puede que te pidamos un abono para separar tu cita; te lo confirmamos por WhatsApp.</p>
        )}
        <Turnstile siteKey={catalog.turnstileSiteKey} onToken={onToken} />
        {error && (
          <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}
        <Button size="lg" block loading={loading} disabled={!name.trim() || phone.replace(/\D/g, '').length < 10 || (!!catalog.policies && !accepted) || (needsTurnstile && !token)} onClick={submit}>
          Separar mi cita
        </Button>
        <p className="text-center text-xs text-muted">Tu cita queda “por confirmar” hasta que te la confirmemos.</p>
      </div>
    </>
  )
}

function DoneStep({ a: booked, onClose }: { a: PublicAppointment; onClose: () => void }) {
  const [a, setA] = useState(booked)
  const manualDeposit = a.depositRequired && a.depositStatus === 'pending' && !a.onlinePayments
  const link = `${location.origin}/cita/${a.token}`
  const msg = `Hola Alma 🤎 Acabo de reservar para el ${formatLongDate(a.startsAt)} a las ${formatTime(a.startsAt)} (${a.services.map(s => s.name).join(' + ')}${a.staffName ? `, con ${a.staffName}` : ''}). Mi nombre es ${a.clientName}. ${link}`
  return (
    <div className="flex flex-col items-center gap-5 pt-8 text-center">
      <Pop className="grid size-16 place-items-center rounded-full bg-clay text-white">
        <Check className="size-8" />
      </Pop>
      <div>
        <h2 className="font-display text-4xl font-semibold">¡Listo, {a.clientName}!</h2>
        <p className="mt-2 text-muted">
          Tu cita quedó para el <strong className="text-ink">{formatLongDate(a.startsAt)}</strong> a las <strong className="text-ink">{formatTime(a.startsAt)}</strong>
          {a.staffName && (
            <>
              {' '}
              con <strong className="text-ink">{a.staffName}</strong>
            </>
          )}
          .{a.status === 'confirmed' ? ' ¡Ya está confirmada!' : ' Te confirmamos por WhatsApp.'}
        </p>
      </div>
      <OnlinePayCard a={a} onPaid={setA} />
      {manualDeposit && (
        <div className="w-full rounded-card bg-blush px-5 py-4 text-left text-sm">
          <p className="font-semibold">Para separarla: abono de {formatMoney(a.depositAmount)}</p>
          <div className="mt-3">
            <PaymentAccounts accounts={a.payments} showQr={false} />
            {a.payments.some(p => p.qrKey) && (
              <a href="/pagar" target="_blank" rel="noopener" className="mt-2 inline-block text-sm font-semibold text-clay underline">
                Ver código QR para pagar
              </a>
            )}
          </div>
          {a.paymentInstructions && <p className="mt-2 whitespace-pre-line">{a.paymentInstructions}</p>}
          <p className="mt-1 text-muted">Envíale el comprobante por WhatsApp.</p>
        </div>
      )}
      <div className="flex w-full flex-col gap-2">
        <a
          href={whatsappUrl(a.business.whatsapp, msg)}
          onClick={() => track('whatsapp', 'reserva')}
          target="_blank"
          rel="noopener"
          className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-whatsapp px-5 font-semibold text-white"
        >
          <MessageCircle className="size-5" /> {manualDeposit ? 'Enviar comprobante a Alma' : 'Avisarle a Alma'}
        </a>
        <Button
          variant="secondary"
          size="lg"
          icon={<CalendarPlus className="size-5" />}
          onClick={() =>
            downloadIcs({
              title: `Cita en Alma Nails Spa 🤎`,
              startsAt: a.startsAt,
              endsAt: new Date(new Date(a.startsAt).getTime() + a.services.reduce((s, x) => s + x.durationMin, 0) * 60_000).toISOString(),
              description: `${a.services.map(s => s.name).join(' + ')}\n${link}`,
              location: a.business.address ? `${a.business.address}, ${a.business.city}` : a.business.city,
              url: link,
            })
          }
        >
          Agregar a mi calendario
        </Button>
        <Link to="/cita/$token" params={{ token: a.token }} className="py-2 text-sm font-semibold text-clay underline" onClick={onClose}>
          Ver mi cita
        </Link>
      </div>
    </div>
  )
}
