import { CalendarPlus, Clock, MapPin, MessageCircle, Navigation, Sparkles, UsersRound } from 'lucide-react'
import { googleDirectionsUrl, mapQuery, wazeUrl } from '@shared/maps'
import { useEffect, useMemo, useState } from 'react'
import { formatDuration, formatMoney } from '@shared/format'
import { holidayName } from '@shared/holidays'
import { photoSrcSet, photoUrl } from '@shared/media'
import { whatsappUrl } from '@shared/messages'
import { localMinutes, todayLocal, weekday } from '@shared/time'
import type { PublicCatalog, Service, WorkingRange } from '@shared/types'
import { Button, cx, Sheet, Skeleton } from '@/components/ui'
import { track } from './track'
import { AlmaLogo, AlmaMark } from '@/components/brand'
import { AnimatePresence, ease, m, Reveal, riseIn, spring, Stagger } from '@/components/motion'

// ---------------------------------------------------------------- hero

/**
 * Hero inspired by the spa itself: the two lit caramel arches of the front wall, the terracotta wave
 * of the logo, and the script "Desde el ser" from their sign.
 */
export function Hero({ catalog, onBook }: { catalog: PublicCatalog | undefined; onBook: () => void }) {
  const c = catalog
  const status = c ? todayStatus(c.hours) : null
  const featured = c?.gallery[0] ?? null
  return (
    <header className="relative overflow-hidden">
      {/* The soft caramel glow behind the arches (pure CSS, no image) */}
      <div aria-hidden className="pointer-events-none absolute -top-40 right-[-20%] size-[42rem] rounded-full bg-[radial-gradient(closest-side,rgba(196,131,74,0.22),transparent)] lg:right-[-6%]" />
      <div className="relative mx-auto grid max-w-7xl gap-8 px-5 pt-5 pb-14 md:grid-cols-[1fr_0.9fr] md:items-center md:gap-12 md:pt-12 lg:gap-20 lg:px-10 lg:pt-16 lg:pb-28">
        <Stagger className="order-2 md:order-1" gap={0.08} delay={0.05}>
          <m.p variants={riseIn} className="text-xs font-semibold tracking-[0.3em] text-muted uppercase">Nails Spa · Brisas de Laureles · Armenia</m.p>
          <m.h1 variants={riseIn} className="mt-4 font-display text-[2.9rem] leading-[1.02] font-medium tracking-tight text-ink md:text-6xl lg:text-[5.4rem] lg:leading-[0.98]">
            Elegancia que se nota en tus <em className="text-clay">manos</em>
          </m.h1>
          <m.p variants={riseIn} className="mt-3 font-script text-4xl text-caramel lg:text-5xl">
            Desde el ser
          </m.p>
          <m.p variants={riseIn} className="mt-5 max-w-md text-[17px] leading-relaxed text-muted lg:max-w-lg lg:text-xl">
            Uñas, pedicure spa con hidromasaje y cuidado de manos en un espacio cálido, pensado para que te consientas sin afán.
          </m.p>
          {status && (
            <m.p variants={riseIn} className="mt-5 inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-sm ring-1 ring-nude/70">
              <span className={cx('size-2 rounded-full', status.open ? 'bg-sage' : 'bg-muted/50')} aria-hidden />
              {status.text}
            </m.p>
          )}
          <m.div variants={riseIn} className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-9">
            <Button size="lg" onClick={onBook} disabled={!c} icon={<CalendarPlus className="size-5" />} className="shadow-lg shadow-clay/20 lg:h-14 lg:px-8 lg:text-[17px]">
              Reservar mi cita
            </Button>
            {c && (
              <a
                href={whatsappUrl(c.business.whatsapp, 'Hola Alma 🤎 quiero información para una cita')}
                onClick={() => track('whatsapp', 'portada')}
                target="_blank"
                rel="noopener"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-surface px-5 font-semibold ring-1 ring-nude hover:bg-blush/50 lg:h-14 lg:px-7"
              >
                <MessageCircle className="size-5 text-whatsapp" /> Escríbenos
              </a>
            )}
          </m.div>
          <m.ul variants={riseIn} className="mt-12 hidden max-w-xl grid-cols-3 gap-6 border-t border-nude/70 pt-7 lg:grid">
            {[
              { icon: CalendarPlus, title: 'Reserva 24/7', text: 'Servicio, día y hora en un minuto.' },
              { icon: UsersRound, title: 'Elige tu manicurista', text: 'O la que esté libre.' },
              { icon: Sparkles, title: 'Pedicure spa', text: 'Sillas con hidromasaje.' },
            ].map(f => (
              <li key={f.title}>
                <f.icon className="size-5 text-clay" />
                <p className="mt-2 text-sm font-semibold">{f.title}</p>
                <p className="text-sm text-muted">{f.text}</p>
              </li>
            ))}
          </m.ul>
        </Stagger>

        {/* Arches: the big one with the team in the spa, a small one with a design */}
        <div className="relative order-1 md:order-2">
          <m.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
            className="arch arch-glow relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden md:max-w-none">
            <img
              src="/images/spa-team-960.webp"
              srcSet="/images/spa-team-960.webp 960w, /images/spa-team-1600.webp 1600w"
              sizes="(min-width: 1024px) 560px, (min-width: 768px) 45vw, 92vw"
              width={960}
              height={642}
              fetchPriority="high"
              alt="El equipo de Alma Nails Spa en sus puestos de manicure, frente a los arcos iluminados del spa"
              className="size-full scale-[1.02] object-cover object-[64%_50%]"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-cocoa/35 via-transparent to-transparent" />
            <p className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-cream/90 px-4 py-1.5 text-[11px] font-semibold tracking-[0.2em] whitespace-nowrap text-ink uppercase backdrop-blur">
              {c?.business.city ?? 'Armenia, Quindío'}
            </p>
          </m.div>
          {featured && (
            <m.img
              initial={{ opacity: 0, x: -24, rotate: -4 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              transition={{ duration: 0.8, ease, delay: 0.45 }}
              src={photoUrl(featured.key, 'thumb')}
              alt=""
              width={480}
              height={600}
              className="arch-tall absolute -bottom-8 -left-4 hidden aspect-[3/4] w-36 object-cover shadow-xl ring-8 ring-cream sm:block lg:-left-12 lg:w-48"
            />
          )}
          <m.div className="absolute -top-2 -right-1 hidden md:block lg:-right-6" initial={{ opacity: 0, scale: 0.5, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.7 }}>
            <AlmaMark className="size-16 text-clay/90 lg:size-20" />
          </m.div>
        </div>
      </div>
    </header>
  )
}

/** Top bar (phone and tablet): logo and booking button, always at hand. */
export function MobileNav({ catalog: c, onBook }: { catalog: PublicCatalog | undefined; onBook: () => void }) {
  return (
    <div className="sticky top-0 z-40 border-b border-nude/50 bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
      <nav aria-label="Inicio" className="flex h-15 items-center justify-between px-5">
        <a href="#top" className="text-clay" aria-label="Alma Nails Spa, inicio">
          <AlmaLogo className="h-8 w-auto" tagline={false} />
        </a>
        <Button size="sm" onClick={onBook} disabled={!c} icon={<CalendarPlus className="size-4" />}>
          Reservar
        </Button>
      </nav>
    </div>
  )
}

/**
 * Floating WhatsApp button for questions. It shows up once the client scrolls past the hero (the hero
 * already has "Escríbenos") and hides while she is booking, so it never competes with the booking.
 * Only on the public page; the message opens ready in WhatsApp (wa.me link).
 */
export function FloatingWhatsApp({ catalog: c, hidden }: { catalog: PublicCatalog | undefined; hidden: boolean }) {
  const [pastHero, setPastHero] = useState(false)
  useEffect(() => {
    const onScroll = () => setPastHero(scrollY > innerHeight * 0.7)
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  const show = !!c && pastHero && !hidden
  return (
    <AnimatePresence>
      {show && (
        <m.a
          key="floating-whatsapp"
          href={whatsappUrl(c.business.whatsapp, 'Hola Alma 🤎 tengo una pregunta')}
          onClick={() => track('whatsapp', 'flotante')}
          target="_blank"
          rel="noopener"
          aria-label="Escríbenos por WhatsApp"
          initial={{ opacity: 0, scale: 0.6, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0, transition: spring }}
          exit={{ opacity: 0, scale: 0.7, y: 12, transition: { duration: 0.16 } }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex h-14 items-center gap-2 rounded-full bg-whatsapp px-4 font-semibold text-white shadow-xl shadow-whatsapp/30 lg:right-8 lg:bottom-8 lg:px-5"
        >
          <MessageCircle className="size-6" aria-hidden />
          <span className="hidden lg:inline">Escríbenos</span>
        </m.a>
      )}
    </AnimatePresence>
  )
}

/** Top bar (desktop): logo, section links and the booking button. */
export function DesktopNav({ catalog: c, onBook }: { catalog: PublicCatalog | undefined; onBook: () => void }) {
  const links = [
    { href: '#trabajos', label: 'Trabajos' },
    { href: '#servicios', label: 'Servicios' },
    { href: '#equipo', label: 'Equipo' },
    { href: '#espacio', label: 'El spa' },
    { href: '#ubicacion', label: 'Visítanos' },
  ]
  return (
    <div className="sticky top-0 z-40 hidden border-b border-nude/50 bg-cream/85 backdrop-blur-md lg:block">
      <nav aria-label="Secciones" className="mx-auto flex h-18 max-w-7xl items-center gap-10 px-10">
        <a href="#top" className="text-clay" aria-label="Alma Nails Spa, inicio">
          <AlmaLogo className="h-10 w-auto" tagline={false} />
        </a>
        <ul className="flex flex-1 items-center gap-8 text-[15px] font-medium text-muted">
          {links.map(l => (
            <li key={l.href}>
              <a href={l.href} className="transition-colors hover:text-clay">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        {c && (
          <a href={`https://instagram.com/${c.business.instagram}`} target="_blank" rel="noopener" className="text-sm font-semibold text-ink hover:text-clay">
            @{c.business.instagram}
          </a>
        )}
        <Button onClick={onBook} disabled={!c} icon={<CalendarPlus className="size-4" />}>
          Reservar
        </Button>
      </nav>
    </div>
  )
}

// ---------------------------------------------------------------- team & space

/** The artists, each in an arch with her color. "Reservar con …" opens the booking with her chosen. */
export function TeamSection({ catalog: c, onBook }: { catalog: PublicCatalog; onBook: (staffId: string) => void }) {
  if (!c.staff.length) return null
  return (
    <Reveal id="equipo" aria-labelledby="team-title" data-track="equipo" className="scroll-mt-24">
      <div className="max-w-2xl">
        <p className="font-script text-3xl text-caramel">Manos que cuidan</p>
        <h2 id="team-title" className="font-display text-4xl font-medium lg:text-6xl">
          Nuestro equipo
        </h2>
        <p className="mt-3 text-[17px] text-muted lg:text-lg">Elige con quién quieres tu cita al reservar, o deja que te atienda la que esté libre.</p>
      </div>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-8">
        {c.staff.map(s => (
          <li key={s.id} className="group flex flex-col rounded-[2rem] bg-surface p-3 ring-1 ring-nude/60 transition-shadow hover:shadow-xl hover:shadow-clay/10">
            <div className="arch-wide relative grid aspect-[4/3] place-items-center overflow-hidden" style={{ background: `linear-gradient(160deg, ${s.color}, ${s.color}cc 55%, #4a3128)` }}>
              <AlmaMark className="absolute -right-6 -bottom-8 size-44 text-white/10 transition-transform duration-700 motion-safe:group-hover:rotate-6" />
              <span className="font-display text-8xl font-medium text-white/95 italic">{s.name.slice(0, 1)}</span>
            </div>
            <div className="flex flex-1 flex-col px-3 pt-4 pb-2">
              <p className="font-display text-3xl font-medium">{s.name}</p>
              {s.title && <p className="text-sm font-semibold text-clay">{s.title}</p>}
              {s.bio && <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.bio}</p>}
              <button type="button" onClick={() => onBook(s.id)} className="mt-4 inline-flex items-center gap-1.5 self-start text-[15px] font-semibold text-clay underline decoration-clay/40 underline-offset-4 hover:decoration-clay">
                <CalendarPlus className="size-4" /> Reservar con {s.name}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Reveal>
  )
}

export function SpaceSection() {
  return (
    <Reveal id="espacio" aria-labelledby="space-title" data-track="estudio" className="grid scroll-mt-24 items-center gap-10 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
      <div className="grid grid-cols-[1.2fr_1fr] items-end gap-3 lg:gap-5">
        <img
          src="/images/spa-pedicure-640.webp"
          srcSet="/images/spa-pedicure-640.webp 640w, /images/spa-pedicure-1070.webp 1070w"
          sizes="(min-width: 1024px) 340px, 50vw"
          width={640}
          height={957}
          loading="lazy"
          alt="Zona de pedicure spa de Alma: dos sillas blancas con tinas de hidromasaje bajo el logo"
          className="arch-tall aspect-[3/4] w-full object-cover"
        />
        <img
          src="/images/spa-lounge-640.webp"
          srcSet="/images/spa-lounge-640.webp 640w, /images/spa-lounge-1070.webp 1070w"
          sizes="(min-width: 1024px) 280px, 42vw"
          width={640}
          height={957}
          loading="lazy"
          alt="Recepción de Alma con detalles de bienvenida, el mezzanine y la zona de pedicure al fondo"
          className="arch-tall mb-10 aspect-[3/4] w-full object-cover object-[50%_60%]"
        />
      </div>
      <div>
        <p className="font-script text-3xl text-caramel">El espacio</p>
        <h2 id="space-title" className="font-display text-4xl font-medium lg:text-6xl">
          Pensado para tu bienestar
        </h2>
        <p className="mt-5 text-[17px] leading-relaxed text-muted lg:text-xl lg:leading-relaxed">
          Luz cálida, arcos color caramelo y un ambiente tranquilo para desconectarte. Cada puesto tiene su lámpara y cada detalle está pensado para tu comodidad.
        </p>
        <ul className="mt-6 grid gap-3 text-[15px] sm:grid-cols-2">
          {['Pedicure spa con hidromasaje', 'Bioseguridad en cada servicio', 'Manicure para caballeros', 'Mini spa para niñas'].map(t => (
            <li key={t} className="flex items-center gap-2.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blush text-clay">
                <Sparkles className="size-3.5" />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  )
}

// ---------------------------------------------------------------- hours

const dayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

/** "8 a. m.", "12 m.", "6:30 p. m." */
function shortTime(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 12 && m === 0) return '12 m.'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'a. m.' : 'p. m.'}`
}

function shortRange(r: WorkingRange) {
  const a = shortTime(r.startMin)
  const b = shortTime(r.endMin)
  // "1 – 6 p. m." when both are in the afternoon
  if (r.startMin >= 13 * 60 && r.endMin >= 13 * 60) return `${a.replace(' p. m.', '')} – ${b}`
  if (r.endMin < 12 * 60) return `${a.replace(' a. m.', '')} – ${b}`
  return `${a} – ${b}`
}

/** Groups consecutive days that share the same hours: "Lunes a sábado". */
function groupDays(hours: WorkingRange[]) {
  const order = [1, 2, 3, 4, 5, 6, 0]
  const key = (wd: number) =>
    hours
      .filter(h => h.weekday === wd)
      .sort((a, b) => a.startMin - b.startMin)
      .map(h => `${h.startMin}-${h.endMin}`)
      .join(',')
  const groups: { days: number[]; ranges: WorkingRange[] }[] = []
  for (const wd of order) {
    const last = groups[groups.length - 1]
    if (last && key(last.days[0]) === key(wd)) last.days.push(wd)
    else groups.push({ days: [wd], ranges: hours.filter(h => h.weekday === wd).sort((a, b) => a.startMin - b.startMin) })
  }
  return groups.map(g => ({
    label: g.days.length === 1 ? dayNames[g.days[0]] : g.days.length === 2 ? `${dayNames[g.days[0]]} y ${dayNames[g.days[1]]}` : `${dayNames[g.days[0]]} a ${dayNames[g.days[g.days.length - 1]]}`,
    ranges: g.ranges,
  }))
}

function todayStatus(hours: WorkingRange[]) {
  const today = todayLocal()
  const now = localMinutes(Date.now())
  const ranges = holidayName(today) ? [] : hours.filter(h => h.weekday === weekday(today)).sort((a, b) => a.startMin - b.startMin)
  const current = ranges.find(r => now >= r.startMin && now < r.endMin)
  if (current) return { open: true, text: `Abierto hoy hasta las ${shortTime(ranges[ranges.length - 1].endMin)}` }
  const later = ranges.find(r => r.startMin > now)
  if (later) return { open: false, text: `Hoy abre a las ${shortTime(later.startMin)}` }
  return { open: false, text: 'Reserva en línea las 24 horas' }
}

// ---------------------------------------------------------------- services

export function ServicesSection({ catalog: c, loading, onBook }: { catalog: PublicCatalog | undefined; loading: boolean; onBook: (serviceId: string | null) => void }) {
  const [tab, setTab] = useState<string | null>(null)
  const [detail, setDetail] = useState<Service | null>(null)
  const mainCats = c ? c.categories.filter(cat => c.services.some(s => s.categoryId === cat.id && s.kind === 'service')) : []
  const active = tab ?? mainCats[0]?.id ?? null
  const photoOf = (id: string) => c?.gallery.find(g => g.serviceId === id) ?? null

  const card = (sv: Service) => {
    const ph = photoOf(sv.id)
    return (
      <li key={sv.id}>
        <button
          type="button"
          onClick={() => setDetail(sv)}
          className="flex w-full items-center gap-3.5 rounded-2xl bg-surface p-3 text-left ring-1 ring-nude/60 transition-colors hover:bg-blush/40 lg:p-4"
        >
          {ph ? (
            <img src={photoUrl(ph.key, 'thumb')} alt="" width={56} height={56} loading="lazy" className="size-14 shrink-0 rounded-xl object-cover lg:size-16" />
          ) : (
            <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-blush text-clay lg:size-16" aria-hidden>
              <Sparkles className="size-5" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-semibold leading-snug lg:text-[17px]">{sv.name}</span>
            <span className="mt-0.5 flex items-center gap-1 text-xs text-muted lg:text-sm">
              <Clock className="size-3.5" /> {formatDuration(sv.durationMin)}
            </span>
          </span>
          <span className={cx('shrink-0 text-right font-semibold tabular-nums lg:text-[17px]', sv.price == null && 'max-w-20 text-xs font-medium text-muted lg:text-sm')}>
            {sv.price == null ? 'Consultar' : formatMoney(sv.price)}
          </span>
        </button>
      </li>
    )
  }

  return (
    <Reveal id="servicios" aria-labelledby="services-title" data-track="servicios" className="scroll-mt-24 lg:grid lg:grid-cols-[19rem_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 id="services-title" className="font-display text-4xl font-semibold lg:text-6xl">
          Servicios
        </h2>
        <p className="mt-1 text-muted lg:hidden">Toca un servicio para ver más o reservarlo.</p>
        <p className="mt-4 hidden text-[17px] leading-relaxed text-muted lg:block">
          Elige un servicio para ver fotos y detalles, o reserva directamente. Los adicionales (diseños, cristales, francés…) los eliges al reservar.
        </p>
        {c && (
          <div className="mt-7 hidden flex-col gap-3 lg:flex">
            <Button size="lg" icon={<CalendarPlus className="size-5" />} onClick={() => onBook(null)}>
              Reservar mi cita
            </Button>
            <a
              href={whatsappUrl(c.business.whatsapp, 'Hola Alma 🤎 tengo una pregunta sobre un servicio')}
              target="_blank"
              rel="noopener"
              onClick={() => track('whatsapp', 'servicios')}
              className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-clay"
            >
              <MessageCircle className="size-4" /> ¿Dudas? Pregúntanos por WhatsApp
            </a>
          </div>
        )}
      </div>
      {loading || !c ? (
        <div className="mt-5 flex flex-col gap-2 lg:mt-0 lg:grid lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div>
          <div role="tablist" aria-label="Categorías" className="-mx-6 mt-5 flex scroll-px-6 gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none] md:mx-0 md:px-0 lg:hidden">
            {mainCats.map(cat => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active === cat.id}
                onClick={() => setTab(cat.id)}
                className={cx('h-10 shrink-0 rounded-full px-5 text-sm font-semibold ring-1 transition-colors', active === cat.id ? 'bg-clay text-white ring-clay' : 'bg-surface text-ink ring-nude')}
              >
                {cat.name}
              </button>
            ))}
          </div>
          {/* Phone: one category at a time (tabs). Desktop: every category, one after another. */}
          <div className="lg:flex lg:flex-col lg:gap-12">
            {mainCats.map(cat => (
              <div key={cat.id} className={cx(cat.id !== active && 'hidden lg:block')} role="tabpanel" aria-label={cat.name}>
                <h3 className="mb-4 hidden items-baseline gap-3 font-display text-3xl font-semibold lg:flex">
                  {cat.name}
                  <span className="font-sans text-sm font-normal text-muted">
                    {(n => `${n} ${n === 1 ? 'servicio' : 'servicios'}`)(c.services.filter(sv => sv.categoryId === cat.id && sv.kind === 'service').length)}
                  </span>
                </h3>
                <ul className="mt-4 grid gap-2 md:grid-cols-2 lg:mt-0 lg:gap-3">{c.services.filter(sv => sv.categoryId === cat.id && sv.kind === 'service').map(card)}</ul>
              </div>
            ))}
          </div>
          <ServiceSheet catalog={c} service={detail} onClose={() => setDetail(null)} onBook={id => (setDetail(null), onBook(id))} />
        </div>
      )}
    </Reveal>
  )
}

function ServiceSheet({ catalog: c, service, onClose, onBook }: { catalog: PublicCatalog; service: Service | null; onClose: () => void; onBook: (id: string) => void }) {
  const photos = service ? c.gallery.filter(g => g.serviceId === service.id) : []
  return (
    <Sheet
      open={!!service}
      onClose={onClose}
      title={service?.name ?? ''}
      footer={
        service && (
          <Button size="lg" block icon={<CalendarPlus className="size-5" />} onClick={() => onBook(service.id)}>
            Reservar este servicio
          </Button>
        )
      }
    >
      {service && (
        <div className="flex flex-col gap-4">
          {photos.length > 0 && (
            <ul className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
              {photos.map(p => (
                <li key={p.id} className="w-[70%] shrink-0 snap-start">
                  <img src={photoUrl(p.key, 'thumb')} srcSet={photoSrcSet(p.key)} sizes="70vw" alt={p.caption ?? service.name} className="aspect-[4/5] w-full rounded-card object-cover" />
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-muted">
              <Clock className="size-4" /> {formatDuration(service.durationMin)} aprox.
            </span>
            <span className="text-xl font-semibold">{service.price == null ? 'Precio a consultar' : formatMoney(service.price)}</span>
          </div>
          {service.description && <p className="leading-relaxed">{service.description}</p>}
        </div>
      )}
    </Sheet>
  )
}

// ---------------------------------------------------------------- visit (map + hours)

const linkBase =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full px-3 text-[15px] whitespace-nowrap sm:px-5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay'

/** One place for "where and when": address, how to get there (Google Maps / Waze) and opening hours. */
export function VisitSection({ catalog: c }: { catalog: PublicCatalog }) {
  const b = c.business
  const query = mapQuery(b)
  const groups = useMemo(() => groupDays(c.hours), [c.hours])
  const status = todayStatus(c.hours)

  return (
    <Reveal id="ubicacion" aria-labelledby="visit-title" data-track="horario" className="scroll-mt-6 lg:scroll-mt-24">
      <h2 id="visit-title" className="font-display text-4xl font-semibold lg:text-6xl">
        Visítanos
      </h2>
      <p className="mt-3 hidden text-[17px] text-muted lg:block">Te esperamos en Brisas de Laureles, {b.city.split(',')[0]}.</p>
      {/* Phone and tablet */}
      <div className="mt-5 grid overflow-hidden rounded-card bg-surface ring-1 ring-nude/60 md:grid-cols-2 lg:hidden">
        <div className="bg-blush/35 p-5 md:p-7 lg:p-9">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-muted uppercase">
            <Clock className="size-4" /> Horario
          </h3>
          <ul className="mt-3 flex flex-col gap-3">
            {groups.map(g => (
              <li key={g.label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <span className="text-[15px] font-semibold first-letter:uppercase">{g.label}</span>
                {g.ranges.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {g.ranges.map(r => (
                      <span key={r.id} className="rounded-full bg-surface px-3 py-1 text-sm font-medium text-clay tabular-nums ring-1 ring-nude/60">
                        {shortRange(r)}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-sm text-muted">Cerrado</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col border-t border-nude/60 p-5 md:border-t-0 md:border-l md:p-7 lg:p-9">
          <p className="flex items-start gap-2.5 text-lg leading-snug font-semibold">
            <MapPin className="mt-0.5 size-5 shrink-0 text-clay" />
            <span>
              {b.address?.trim() || b.name}
              <span className="block text-[15px] font-normal text-muted">{b.city}</span>
            </span>
          </p>
          {b.directions && <p className="mt-3 rounded-2xl bg-blush/70 px-4 py-3 text-[15px] leading-relaxed">{b.directions}</p>}
          {query && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={googleDirectionsUrl(b, query)} target="_blank" rel="noopener" onClick={() => track('directions', 'google')} className={cx(linkBase, 'bg-clay text-white hover:bg-clay-dark')}>
                <Navigation className="size-4" /> Google Maps
              </a>
              <a href={wazeUrl(b, query)} target="_blank" rel="noopener" onClick={() => track('directions', 'waze')} className={cx(linkBase, 'bg-surface text-ink ring-1 ring-nude hover:bg-blush/60')}>
                <Navigation className="size-4" /> Waze
              </a>
            </div>
          )}
          <a
            href={whatsappUrl(b.whatsapp, '¡Hola! Voy en camino a mi cita, ¿me ayudas con la ubicación?')}
            target="_blank"
            rel="noopener"
            onClick={() => track('whatsapp', 'ubicacion')}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-clay md:mt-auto md:pt-5"
          >
            <MessageCircle className="size-4" /> ¿Te perdiste? Escríbenos
          </a>
        </div>
      </div>

      {/* Desktop */}
      <div className="mt-10 hidden grid-cols-[1.15fr_1fr] gap-6 lg:grid">
        <div className="relative flex min-h-[32rem] flex-col justify-end overflow-hidden rounded-[2rem] bg-gradient-to-br from-clay to-clay-dark p-12 text-white">
          <MapPin aria-hidden strokeWidth={0.6} className="absolute -top-16 -right-20 size-[30rem] text-white/[0.07]" />
          
          <div className="relative">
            <p className="text-xs font-semibold tracking-[0.22em] text-white/70 uppercase">Dirección</p>
            <p className="mt-3 font-display text-5xl leading-tight font-semibold [font-variant-numeric:lining-nums]">{b.address?.trim() || b.name}</p>
            <p className="mt-1 text-lg text-white/80">{b.city}</p>
            {b.directions && <p className="mt-5 max-w-lg rounded-2xl bg-white/12 px-5 py-4 text-[15px] leading-relaxed backdrop-blur-sm">{b.directions}</p>}
            {query && (
              <div className="mt-7 flex gap-3">
                <a
                  href={googleDirectionsUrl(b, query)}
                  target="_blank"
                  rel="noopener"
                  onClick={() => track('directions', 'google')}
                  className={cx(linkBase, 'bg-white px-7 text-clay-dark hover:bg-blush')}
                >
                  <Navigation className="size-4" /> Cómo llegar con Google Maps
                </a>
                <a
                  href={wazeUrl(b, query)}
                  target="_blank"
                  rel="noopener"
                  onClick={() => track('directions', 'waze')}
                  className={cx(linkBase, 'px-7 text-white ring-1 ring-white/50 hover:bg-white/10')}
                >
                  <Navigation className="size-4" /> Waze
                </a>
              </div>
            )}
            <a
              href={whatsappUrl(b.whatsapp, '¡Hola! Voy en camino a mi cita, ¿me ayudas con la ubicación?')}
              target="_blank"
              rel="noopener"
              onClick={() => track('whatsapp', 'ubicacion')}
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white/85 hover:text-white"
            >
              <MessageCircle className="size-4" /> ¿Te perdiste? Escríbenos por WhatsApp
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-[2rem] bg-surface p-9 ring-1 ring-nude/60">
            <div className="flex items-center justify-between gap-4">
              <h3 className="flex items-center gap-2 font-display text-3xl font-semibold">Horario</h3>
              {status && (
                <span className="inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 text-sm ring-1 ring-nude/70">
                  <span className={cx('size-2 rounded-full', status.open ? 'bg-sage' : 'bg-muted/50')} aria-hidden />
                  {status.text}
                </span>
              )}
            </div>
            <ul className="mt-6 flex flex-col">
              {[1, 2, 3, 4, 5, 6, 0].map(wd => {
                const ranges = c.hours.filter(h => h.weekday === wd).sort((x, y) => x.startMin - y.startMin)
                const isToday = weekday(todayLocal()) === wd
                return (
                  <li key={wd} className={cx('flex items-center justify-between gap-4 rounded-xl px-4 py-2.5', isToday && 'bg-blush')}>
                    <span className={cx('text-[15px] first-letter:uppercase', isToday ? 'font-semibold text-clay' : 'font-medium')}>
                      {dayNames[wd]}
                      {isToday && <span className="ml-2 text-xs font-semibold tracking-wide uppercase">Hoy</span>}
                    </span>
                    <span className={cx('text-[15px] tabular-nums', ranges.length ? 'text-ink' : 'text-muted')}>{ranges.length ? ranges.map(shortRange).join('  ·  ') : 'Cerrado'}</span>
                  </li>
                )
              })}
            </ul>
          </div>
          {c.policies && (
            <div className="flex-1 rounded-[2rem] bg-blush/60 p-9">
              <h3 className="font-display text-3xl font-semibold">Antes de tu cita</h3>
              <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-line">{c.policies}</p>
            </div>
          )}
        </div>
      </div>
    </Reveal>
  )
}
