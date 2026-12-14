import { MessageCircleHeart, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { whatsappUrl } from '@shared/messages'
import type { PublicCatalog } from '@shared/types'
import { AlmaMark } from '@/components/brand'
import { AnimatePresence, ease, m, spring } from '@/components/motion'
import { todayStatus } from './sections'
import { track } from './track'

/*
 * Floating WhatsApp button for questions (public page only).
 * - Shows up once the client scrolls past the hero (the hero already has "Escríbenos").
 * - Hides while she is booking, so it never competes with the booking.
 * - A small greeting bubble appears once per visit and goes away on its own.
 * - Green dot when the spa is open right now. The message opens ready in WhatsApp (wa.me link).
 */

const HINT_KEY = 'alma-wa-hint'
const MESSAGE = 'Hola Alma 🤎 tengo una pregunta'

function hintSeen() {
  try {
    return sessionStorage.getItem(HINT_KEY) === '1'
  } catch {
    return true
  }
}

function markHintSeen() {
  try {
    sessionStorage.setItem(HINT_KEY, '1')
  } catch {
    // Private mode: the hint simply shows again next time.
  }
}

export function FloatingWhatsApp({ catalog: c, hidden }: { catalog: PublicCatalog | undefined; hidden: boolean }) {
  const [pastHero, setPastHero] = useState(false)
  const [hint, setHint] = useState(false)

  useEffect(() => {
    const onScroll = () => setPastHero(scrollY > innerHeight * 0.7)
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  const show = !!c && pastHero && !hidden

  // The greeting: 2.5 s after the button first appears, once per visit, gone after 8 s.
  useEffect(() => {
    if (!show || hintSeen()) return
    const open = setTimeout(() => {
      setHint(true)
      markHintSeen()
    }, 2500)
    return () => clearTimeout(open)
  }, [show])
  useEffect(() => {
    if (!hint) return
    const close = setTimeout(() => setHint(false), 8000)
    return () => clearTimeout(close)
  }, [hint])

  if (!c) return null
  const href = whatsappUrl(c.business.whatsapp, MESSAGE)
  const open = todayStatus(c.hours).open
  const go = (from: string) => {
    track('whatsapp', from)
    setHint(false)
  }

  return (
    <AnimatePresence>
      {show && (
        <m.div
          key="floating-whatsapp"
          className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex items-end gap-3 lg:right-8 lg:bottom-8"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease } }}
          exit={{ opacity: 0, y: 16, transition: { duration: 0.18 } }}
        >
          <AnimatePresence>
            {hint && (
              <m.div
                key="hint"
                className="relative mb-2 w-[17.5rem] origin-bottom-right"
                initial={{ opacity: 0, scale: 0.85, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: spring }}
                exit={{ opacity: 0, scale: 0.9, y: 6, transition: { duration: 0.16 } }}
              >
                <a
                  href={href}
                  target="_blank"
                  rel="noopener"
                  onClick={() => go('flotante-saludo')}
                  className="flex items-start gap-3 rounded-3xl rounded-br-md bg-surface p-3.5 pr-8 shadow-xl ring-1 shadow-cocoa/10 ring-nude/70"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush">
                    <AlmaMark className="size-6 text-clay" />
                  </span>
                  <span className="min-w-0 leading-snug">
                    <span className="block text-[15px] font-semibold text-ink">¿Tienes alguna duda?</span>
                    <span className="block text-sm text-muted">Escríbenos, te respondemos por WhatsApp 🤎</span>
                  </span>
                </a>
                <button type="button" aria-label="Cerrar mensaje" onClick={() => setHint(false)} className="absolute top-2 right-2 grid size-7 place-items-center rounded-full text-muted hover:bg-blush">
                  <X className="size-4" />
                </button>
              </m.div>
            )}
          </AnimatePresence>

          <m.a
            href={href}
            target="_blank"
            rel="noopener"
            onClick={() => go('flotante')}
            aria-label="Escríbenos por WhatsApp"
            className="group relative flex h-15 items-center rounded-full bg-gradient-to-br from-[#2fb36a] to-whatsapp text-white shadow-[0_14px_34px_-10px_rgb(31_143_78/0.65)] ring-4 ring-cream"
            initial={{ scale: 0.6 }}
            animate={{ scale: 1, transition: { ...spring, delay: 0.05 } }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.93 }}
          >
            {/* Two soft waves when it appears, to catch the eye without being annoying. */}
            <m.span
              aria-hidden
              className="absolute inset-0 rounded-full bg-whatsapp"
              initial={{ scale: 1, opacity: 0.45 }}
              animate={{ scale: 1.7, opacity: 0 }}
              transition={{ duration: 1.6, ease: 'easeOut', repeat: 1, delay: 0.5 }}
            />
            <span className="relative grid size-15 place-items-center">
              <MessageCircleHeart className="size-7" strokeWidth={1.9} />
            </span>
            {/* Desktop: the label slides out on hover. */}
            <span className="relative hidden max-w-0 overflow-hidden pr-0 font-semibold whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-40 group-hover:pr-6 lg:block">
              Escríbenos
            </span>
            {open && (
              <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-cream" title="Estamos atendiendo">
                <span className="size-2.5 rounded-full bg-sage" />
              </span>
            )}
          </m.a>
        </m.div>
      )}
    </AnimatePresence>
  )
}
