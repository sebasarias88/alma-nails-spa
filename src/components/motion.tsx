import { AnimatePresence, LazyMotion, MotionConfig, useDragControls, type HTMLMotionProps, type Transition, type Variants } from 'motion/react'
import * as m from 'motion/react-m'
import { useState, type ReactNode } from 'react'

/*
 * Animation system (motion.dev, the library formerly called Framer Motion).
 * Every timing lives here so the whole app moves the same way: soft entrances, quicker exits.
 *
 * - <MotionProvider> wraps the app. LazyMotion + `m.*` components keep the bundle small: the
 *   animation engine loads in its own chunk (motion-features.ts). "strict": using `motion.*` by
 *   mistake throws in development.
 * - reducedMotion="user": if the phone has "reduce motion" on, changes are instant.
 * - Rule of thumb: animate opacity and transform only (never width/height/top), so it stays at 60 fps.
 */

export { AnimatePresence, m, useDragControls }

/** Soft landing for things that appear; a quick ease-in for things that leave. */
export const ease = [0.22, 1, 0.36, 1] as const
export const easeIn = [0.4, 0, 1, 1] as const
export const duration = { fast: 0.16, base: 0.26, slow: 0.6 }
/** For small elements that should feel physical (checks, badges, toggles). */
export const spring: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 }

const loadFeatures = () => import('./motion-features').then(r => r.default)

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: duration.base, ease }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}

/** Fade + small rise. Used by lists, cards and anything that appears. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: duration.base, ease } },
  exit: { opacity: 0, y: 6, transition: { duration: duration.fast, ease: easeIn } },
}

/** Bigger, slower rise for the public page's hero lines. */
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
}

const stagger = (gap: number, delay: number): Variants => ({ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } })

type ListTag = 'div' | 'ul' | 'ol'
type ItemTag = 'div' | 'li'

/** A list whose <StaggerItem> children appear one after another (only the first time it shows). */
export function Stagger({ as = 'div', gap = 0.035, delay = 0, ...rest }: { as?: ListTag; gap?: number; delay?: number } & HTMLMotionProps<'div'>) {
  const Comp = m[as] as typeof m.div
  return <Comp variants={stagger(gap, delay)} initial="hidden" animate="show" {...rest} />
}

export function StaggerItem({ as = 'div', ...rest }: { as?: ItemTag } & HTMLMotionProps<'div'>) {
  const Comp = m[as] as typeof m.div
  return <Comp variants={fadeUp} {...rest} />
}

/**
 * An item of a live list (wrap the .map in <AnimatePresence initial={false}>): it fades in when it
 * is added (a new booking arrives), fades out when removed (confirmed, deleted) and the others
 * slide into their new place instead of jumping.
 */
export function ListItem({ as = 'div', ...rest }: { as?: ItemTag } & HTMLMotionProps<'div'>) {
  const Comp = m[as] as typeof m.div
  return <Comp layout="position" variants={fadeUp} initial="hidden" animate="show" exit="exit" {...rest} />
}

/** Public page: a section rises into view the first time it is scrolled to. */
export function Reveal({ as = 'section', ...rest }: { as?: 'section' | 'div' } & HTMLMotionProps<'section'>) {
  const Comp = m[as] as typeof m.section
  return <Comp initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -10% 0px' }} transition={{ duration: duration.slow, ease }} {...rest} />
}

/** Entrance of a whole screen when the route changes. */
export function PageIn({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <m.div key={id} className={className} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
      {children}
    </m.div>
  )
}

const slide: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0, transition: { duration: duration.base, ease } },
  leave: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: duration.fast, ease: easeIn } }),
}

/**
 * Swaps one view for another (wizard steps, views inside a sheet, payment stages).
 * Pass `order` (the step number) and it slides forward or back on its own; without it, it crossfades.
 */
export function Swap({ id, order, children, className }: { id: string; order?: number; children: ReactNode; className?: string }) {
  // Remember the previous step to know the direction (state updated during render: React's
  // "store information from previous renders" pattern, safe in StrictMode).
  const [prev, setPrev] = useState({ order: order ?? 0, dir: 0 })
  const current = order ?? 0
  if (current !== prev.order) setPrev({ order: current, dir: current > prev.order ? 1 : -1 })
  const dir = order == null ? 0 : current !== prev.order ? (current > prev.order ? 1 : -1) : prev.dir
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir}>
      <m.div key={id} className={className} custom={dir} variants={slide} initial="enter" animate="center" exit="leave">
        {children}
      </m.div>
    </AnimatePresence>
  )
}

/** Shows or hides content by animating its height (expandable sections). */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          className={className}
          style={{ overflow: 'hidden' }}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0, transition: { duration: duration.fast, ease: easeIn } }}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  )
}

/** A success check that pops in (payment approved, booking done). */
export function Pop({ children, className, delay = 0.1 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <m.span className={className} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay }}>
      {children}
    </m.span>
  )
}
