import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { searchKey } from '@shared/phone'
import { AnimatePresence, duration, ease, easeIn, m, spring, useDragControls } from './motion'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

// ---------------------------------------------------------------- spinner & button

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cx('inline-block size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin', className)} />
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'whatsapp' | 'soft'
const variants: Record<Variant, string> = {
  primary: 'bg-clay text-white hover:bg-clay-dark active:bg-clay-dark',
  secondary: 'bg-surface text-ink ring-1 ring-nude hover:bg-blush/60',
  soft: 'bg-blush text-clay hover:bg-nude/70',
  ghost: 'text-ink hover:bg-blush/70',
  danger: 'bg-surface text-danger ring-1 ring-danger/30 hover:bg-danger/5',
  whatsapp: 'bg-whatsapp text-white hover:brightness-95',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  loading?: boolean
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  block?: boolean
}

/** Loading keeps the size (spinner on top of the invisible label) and blocks double taps. */
export function Button({ variant = 'primary', loading, size = 'md', icon, block, className, children, disabled, ...rest }: ButtonProps) {
  const sizes = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-4 text-[15px] gap-2', lg: 'h-13 px-5 text-base gap-2' }
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-colors select-none',
        sizes[size],
        variants[variant],
        block && 'w-full',
        disabled && !loading && 'opacity-45',
        loading && 'cursor-wait',
        className,
      )}
    >
      <span className={cx('inline-flex items-center gap-[inherit]', loading && 'invisible')}>
        {icon}
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
          <span className="sr-only">Cargando…</span>
        </span>
      )}
    </button>
  )
}

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={cx('grid size-10 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-blush/70 disabled:opacity-40', className)}>
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- form fields

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? <p className="text-sm text-danger">{error}</p> : hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  )
}

const inputBase = 'w-full rounded-2xl bg-surface px-4 text-base text-ink ring-1 ring-nude outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-clay disabled:opacity-60'

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(inputBase, 'h-12', className)} />
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(inputBase, 'min-h-24 py-3 leading-relaxed', className)} />
}

/** Money input: shows thousands separators while typing, emits an integer or null. */
export function MoneyInput({ value, onChange, id, placeholder = '$ 0', ...rest }: { value: number | null; onChange: (v: number | null) => void; id?: string; placeholder?: string; autoFocus?: boolean }) {
  const text = value == null ? '' : `$ ${value.toLocaleString('es-CO')}`
  return (
    <input
      {...rest}
      id={id}
      inputMode="numeric"
      className={cx(inputBase, 'h-12 tabular-nums')}
      placeholder={placeholder}
      value={text}
      onChange={e => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 9)
        onChange(digits ? Number(digits) : null)
      }}
    />
  )
}

// ---------------------------------------------------------------- toggle & segmented

export function Toggle({ checked, onChange, label, description, loading, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: ReactNode; loading?: boolean; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={loading || undefined}
        disabled={disabled || loading}
        onClick={() => onChange(!checked)}
        className={cx('relative h-8 w-13 shrink-0 rounded-full transition-colors', checked ? 'bg-clay' : 'bg-nude', disabled && !loading && 'opacity-50')}
      >
        <m.span className="absolute top-1 left-1 grid size-6 place-items-center rounded-full bg-white shadow" initial={false} animate={{ x: checked ? 20 : 0 }} transition={spring}>
          {loading && <Spinner className="size-3.5 text-clay" />}
        </m.span>
      </button>
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  const pill = useId() // each Segmented has its own sliding pill
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-blush p-1">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('relative h-9 flex-1 rounded-full px-3 text-sm font-semibold transition-colors', value === o.value ? 'text-clay' : 'text-muted')}
        >
          {value === o.value && <m.span layoutId={pill} className="absolute inset-0 rounded-full bg-surface shadow-sm" transition={spring} aria-hidden />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- sheet (bottom sheet on phone, side panel on desktop)

/** Tracks a CSS media query (e.g. desktop vs phone layout). */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    cb => {
      const mq = matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

/**
 * Bottom sheet on the phone (slides up, drag it down to close) and side panel on desktop (slides in
 * from the right). It is a native <dialog>: focus stays inside and Esc closes it. On close the
 * dialog waits for the exit animation before it really closes.
 */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const openRef = useRef(open)
  openRef.current = open
  // While it slides out, keep showing what it had: the parent usually clears its data on close.
  const shown = useRef({ title, children, footer })
  if (open) shown.current = { title, children, footer }
  const desktop = useMediaQuery('(min-width: 48rem)')
  const drag = useDragControls()
  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
  }, [open])
  const hidden = desktop ? { x: '100%' } : { y: '100%' }
  return (
    <dialog
      ref={ref}
      aria-label={shown.current.title}
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      className="sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      <AnimatePresence onExitComplete={() => !openRef.current && ref.current?.close()}>
        {open && (
          <m.div key="backdrop" aria-hidden className="absolute inset-0 bg-ink/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: duration.fast } }} onClick={onClose} />
        )}
        {open && (
          <m.div
            key="panel"
            className={cx(
              'absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-[1.75rem] bg-cream shadow-2xl md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:rounded-none md:rounded-l-[1.75rem]',
              wide ? 'md:w-[34rem]' : 'md:w-[28rem]',
            )}
            initial={hidden}
            animate={{ x: 0, y: 0, transition: { duration: 0.34, ease } }}
            exit={{ ...hidden, transition: { duration: 0.22, ease: easeIn } }}
            // Phone: drag down from the handle or the title to close.
            drag={desktop ? false : 'y'}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 650) onClose()
            }}
          >
            <div className="touch-none select-none" onPointerDown={e => !desktop && drag.start(e)}>
              <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-nude md:hidden" aria-hidden />
              <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
                <h2 className="font-display text-2xl leading-tight font-semibold">{shown.current.title}</h2>
                <IconButton label="Cerrar" onClick={onClose} onPointerDown={e => e.stopPropagation()}>
                  <X className="size-5" />
                </IconButton>
              </header>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{shown.current.children}</div>
            {shown.current.footer && <footer className="border-t border-nude/70 bg-cream px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{shown.current.footer}</footer>}
          </m.div>
        )}
      </AnimatePresence>
    </dialog>
  )
}

// ---------------------------------------------------------------- picker (custom select)

export interface PickerOption<T extends string> {
  value: T
  label: string
  hint?: string
  disabled?: boolean
}

/** Replaces <select>: opens a sheet with the options (and a search box when there are more than 8). */
export function Picker<T extends string>({
  value,
  onChange,
  options,
  placeholder = 'Elegir…',
  label,
  id,
  loading,
  columns,
  searchable = true,
}: {
  value: T | null
  onChange: (v: T) => void
  options: PickerOption<T>[]
  placeholder?: string
  label: string
  id?: string
  loading?: boolean
  /** Show options as a grid of buttons (days, months) instead of a list. */
  columns?: number
  searchable?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const current = options.find(o => o.value === value)
  const filtered = useMemo(() => (q ? options.filter(o => searchKey(o.label).includes(searchKey(q))) : options), [q, options])
  return (
    <>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-busy={loading || undefined}
        disabled={loading}
        onClick={() => {
          setQ('')
          setOpen(true)
        }}
        className={cx(inputBase, 'flex h-12 items-center justify-between gap-2 text-left')}
      >
        <span className={cx('truncate', !current && 'text-muted/80')}>{loading ? 'Cargando…' : (current?.label ?? placeholder)}</span>
        {loading ? <Spinner className="text-muted" /> : <ChevronDown className="size-4 shrink-0 text-muted" />}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {searchable && !columns && options.length > 8 && (
          <div className="sticky top-0 z-10 bg-cream pb-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
              <TextInput autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar…" className="pl-10" aria-label="Buscar" />
            </div>
          </div>
        )}
        {columns ? (
          <ul role="listbox" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {options.map(o => (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  disabled={o.disabled}
                  onClick={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                  className={cx('h-12 w-full rounded-2xl text-[15px] font-semibold ring-1 transition-colors', o.value === value ? 'bg-clay text-white ring-clay' : 'bg-surface ring-nude hover:bg-blush/60', o.disabled && 'opacity-40')}
                >
                  {o.label}
                </button>
              </li>
            ))}
          </ul>
        ) : (
        <ul role="listbox" aria-label={label} className="flex flex-col gap-1">
          {filtered.map(o => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                disabled={o.disabled}
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
                className={cx('flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left', o.value === value ? 'bg-blush text-clay' : 'hover:bg-blush/60', o.disabled && 'opacity-45')}
              >
                <span className="flex-1">
                  <span className="block font-medium">{o.label}</span>
                  {o.hint && <span className="block text-sm text-muted">{o.hint}</span>}
                </span>
                {o.value === value && <Check className="size-5" />}
              </button>
            </li>
          ))}
          {!filtered.length && <li className="px-4 py-6 text-center text-muted">Sin resultados</li>}
        </ul>
        )}
      </Sheet>
    </>
  )
}

// ---------------------------------------------------------------- figures

/**
 * A money amount or number in a card: at its normal size when it fits, and smaller when the card
 * is narrow (3 cards in a row on a small phone), so it never spills out of the card.
 * The card measures its own width (CSS container query) and the font follows the number of characters.
 */
export function Amount({ value, max = 1.5, className }: { value: string; /** Normal size in rem. */ max?: number; className?: string }) {
  const width = (value.length * 0.62).toFixed(2) // a digit is ~0.6 of the font size wide
  return (
    <span className="@container block min-w-0">
      <span className={cx('block whitespace-nowrap tabular-nums', className)} style={{ fontSize: `min(${max}rem, calc(100cqi / ${width}))` }}>
        {value}
      </span>
    </span>
  )
}

// ---------------------------------------------------------------- loading & empty

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('rounded-2xl bg-nude/45 motion-safe:animate-pulse', className)} />
}

export function SkeletonList({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-busy className={cx('flex flex-col gap-3', className)}>
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-20" />
      ))}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-nude px-6 py-10 text-center">
      <p className="font-display text-xl font-semibold">{title}</p>
      {children && <p className="max-w-xs text-sm text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-card bg-danger/8 px-5 py-4 text-danger">
      <p>{message}</p>
      {onRetry && (
        <Button size="sm" variant="danger" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-card bg-surface p-4 shadow-[0_1px_0_rgba(43,32,36,0.04)] ring-1 ring-nude/60', className)}>{children}</section>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 px-1">
      <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}
