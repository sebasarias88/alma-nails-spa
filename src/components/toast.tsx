import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AnimatePresence, m, spring } from './motion'
import { cx } from './ui'

type Toast = { id: number; text: string; tone: 'ok' | 'error' | 'notice' }
const Ctx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const show = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), tone === 'error' ? 5000 : tone === 'notice' ? 7000 : 2800)
  }, [])
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] flex flex-col items-center gap-2 px-4">
        <AnimatePresence initial={false}>
        {toasts.map(t => (
          <m.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: spring }}
            exit={{ opacity: 0, y: -10, scale: 0.98, transition: { duration: 0.16 } }}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cx('max-w-sm rounded-2xl px-4 py-3 text-sm font-medium shadow-lg', t.tone === 'error' ? 'bg-danger text-white' : t.tone === 'notice' ? 'bg-surface text-ink ring-1 ring-clay/30 shadow-xl shadow-clay/10' : 'bg-ink text-white')}>
            {t.text}
          </m.div>
        ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
