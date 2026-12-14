import { Building2, Check, CreditCard, Landmark, Lock, Smartphone } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { formatMoney, formatShortDate, formatTime } from '@shared/format'
import type { OnlinePaymentResult, OnlinePayMethod, PublicAppointment } from '@shared/types'
import { api, errorMessage } from '@/lib/api'
import { Button, cx, Sheet, Spinner } from '@/components/ui'
import { track } from './track'
import { Pop, Swap } from '@/components/motion'

/*
 * Online payment of an appointment (payment gateway). In the demo the checkout is simulated:
 * the server records it only with DEMO_MODE = "1". With a real gateway the payment happens in the
 * gateway's own widget and is confirmed by its signed webhook (see worker/online.ts).
 */

const METHODS: { id: OnlinePayMethod; label: string; hint: string; icon: ReactNode }[] = [
  { id: 'nequi', label: 'Nequi', hint: 'Apruebas el pago desde la app de Nequi.', icon: <Smartphone className="size-5" /> },
  { id: 'pse', label: 'PSE', hint: 'Pagas desde tu banco con débito a tu cuenta.', icon: <Landmark className="size-5" /> },
  { id: 'card', label: 'Tarjeta', hint: 'Crédito o débito: Visa, Mastercard, Amex.', icon: <CreditCard className="size-5" /> },
  { id: 'bancolombia', label: 'Botón Bancolombia', hint: 'Entras a tu Bancolombia y apruebas.', icon: <Building2 className="size-5" /> },
]

type Option = 'deposit' | 'full'

const depositPending = (a: PublicAppointment) => a.depositRequired && a.depositStatus === 'pending'

/** Card on the booking confirmation and on the appointment page. Renders nothing when there is nothing to pay. */
export function OnlinePayCard({ a, onPaid }: { a: PublicAppointment; onPaid: (a: PublicAppointment) => void }) {
  const [option, setOption] = useState<Option | null>(null)
  const open = ['pending', 'confirmed'].includes(a.status)
  if (!a.onlinePayments || !open || a.balance == null) return null
  const deposit = depositPending(a) ? Math.min(a.depositAmount ?? 0, a.balance) : 0

  return (
    <div className="w-full rounded-card bg-surface p-5 text-left ring-1 ring-nude/60">
      {a.paidOnline > 0 && (
        <p className="mb-3 flex items-center gap-2 rounded-2xl bg-sage/15 px-3.5 py-2.5 text-sm font-semibold text-sage">
          <Check className="size-4" /> Pagaste {formatMoney(a.paidOnline)} en línea
        </p>
      )}
      {a.balance > 0 ? (
        <>
          <p className="font-semibold">{a.paidOnline > 0 ? `Te quedan ${formatMoney(a.balance)} por pagar` : 'Paga en línea y llega sin pendientes'}</p>
          <p className="mt-1 text-sm text-muted">
            {a.paidOnline > 0
              ? 'Si quieres, págalo ahora; si no, lo pagas en el spa el día de tu cita.'
              : deposit > 0
                ? 'Con el abono tu cita queda separada y confirmada al instante.'
                : 'Tu cita queda confirmada al instante y en el spa no pagas nada más.'}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {deposit > 0 && (
              <Button size="lg" onClick={() => setOption('deposit')}>
                Pagar abono · {formatMoney(deposit)}
              </Button>
            )}
            <Button size="lg" variant={deposit > 0 ? 'secondary' : 'primary'} onClick={() => setOption('full')}>
              {a.paidOnline > 0 ? 'Pagar el resto' : 'Pagar todo'} · {formatMoney(a.balance)}
            </Button>
          </div>
          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
            {METHODS.map(m => (
              <span key={m.id}>{m.label}</span>
            ))}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted">Tu cita está pagada. En el spa no tienes que pagar nada más 🤎</p>
      )}
      <CheckoutSheet a={a} option={option} onClose={() => setOption(null)} onPaid={onPaid} />
    </div>
  )
}

type Stage = 'method' | 'processing' | 'approved'

function CheckoutSheet({ a, option, onClose, onPaid }: { a: PublicAppointment; option: Option | null; onClose: () => void; onPaid: (a: PublicAppointment) => void }) {
  const [method, setMethod] = useState<OnlinePayMethod>('nequi')
  const [stage, setStage] = useState<Stage>('method')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<OnlinePaymentResult | null>(null)
  const amount = option === 'deposit' ? Math.min(a.depositAmount ?? 0, a.balance ?? 0) : (a.balance ?? 0)

  function close() {
    if (stage === 'processing') return
    setStage('method')
    setResult(null)
    setError(null)
    onClose()
  }

  async function pay() {
    setStage('processing')
    setError(null)
    try {
      // The short wait mimics the bank's approval, so the demo feels like the real thing.
      const [r] = await Promise.all([
        api<OnlinePaymentResult>(`public/appointments/${a.token}/pay`, { body: { option, method } }),
        new Promise(resolve => setTimeout(resolve, 1800)),
      ])
      track('online_payment', `${option}:${method}`)
      setResult(r)
      setStage('approved')
      onPaid(r.appointment)
    } catch (e) {
      setError(errorMessage(e))
      setStage('method')
    }
  }

  return (
    <Sheet
      open={option != null}
      onClose={close}
      title={stage === 'approved' ? 'Pago aprobado' : 'Pago seguro'}
      footer={
        stage === 'approved' ? (
          <Button block size="lg" onClick={close}>
            Listo
          </Button>
        ) : (
          <Button block size="lg" loading={stage === 'processing'} icon={<Lock className="size-4" />} onClick={pay}>
            Pagar {formatMoney(amount)}
          </Button>
        )
      }
    >
      <Swap id={stage} order={stage === 'method' ? 0 : stage === 'processing' ? 1 : 2}>
      {stage === 'approved' && result ? (
        <div className="flex flex-col items-center gap-4 pt-6 text-center">
          <Pop className="grid size-16 place-items-center rounded-full bg-sage text-white">
            <Check className="size-8" />
          </Pop>
          <div>
            <p className="font-display text-3xl font-semibold">{formatMoney(result.amount)}</p>
            <p className="mt-1 text-muted">Pagaste con {METHODS.find(m => m.id === method)?.label}. Tu cita quedó confirmada.</p>
          </div>
          <dl className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl bg-blush/70 px-4 py-3 text-left text-sm">
            <dt className="text-muted">Referencia</dt>
            <dd className="text-right font-semibold tabular-nums">{result.reference}</dd>
            <dt className="text-muted">Cita</dt>
            <dd className="text-right">
              {formatShortDate(a.startsAt)}, {formatTime(a.startsAt)}
            </dd>
            {result.appointment.balance != null && result.appointment.balance > 0 && (
              <>
                <dt className="text-muted">Pagas en el spa</dt>
                <dd className="text-right">{formatMoney(result.appointment.balance)}</dd>
              </>
            )}
          </dl>
          <p className="text-xs text-muted">Alma ya recibió el aviso de tu pago.</p>
        </div>
      ) : stage === 'processing' ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center" role="status">
          <Spinner className="size-9 text-clay" />
          <p className="font-semibold">Procesando tu pago…</p>
          <p className="text-sm text-muted">No cierres esta ventana.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-blush/70 px-4 py-3">
            <p className="text-sm text-muted">{option === 'deposit' ? 'Abono para separar tu cita' : 'Pago de tu cita'}</p>
            <p className="font-display text-4xl font-semibold">{formatMoney(amount)}</p>
            <p className="mt-1 text-sm">
              {a.services.map(s => s.name).join(' + ')} · {formatShortDate(a.startsAt)}, {formatTime(a.startsAt)}
            </p>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">¿Cómo quieres pagar?</legend>
            {METHODS.map(m => (
              <button
                key={m.id}
                type="button"
                aria-pressed={method === m.id}
                onClick={() => setMethod(m.id)}
                className={cx(
                  'flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left ring-1 transition-colors',
                  method === m.id ? 'ring-2 ring-clay' : 'ring-nude hover:bg-blush/40',
                )}
              >
                <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', method === m.id ? 'bg-clay text-white' : 'bg-blush text-clay')}>{m.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.label}</span>
                  <span className="block text-sm text-muted">{m.hint}</span>
                </span>
                <span className={cx('grid size-5 shrink-0 place-items-center rounded-full ring-1', method === m.id ? 'bg-clay ring-clay' : 'ring-nude')} aria-hidden>
                  {method === m.id && <Check className="size-3.5 text-white" />}
                </span>
              </button>
            ))}
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <p className="flex items-start gap-2 text-xs text-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            Pago procesado por una pasarela certificada; Alma nunca ve los datos de tu tarjeta. Demo: no se cobra dinero real.
          </p>
        </div>
      )}
      </Swap>
    </Sheet>
  )
}
