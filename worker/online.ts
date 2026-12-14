import { formatMoney, formatShortDate, formatTime } from '../shared/format'
import type { AppointmentSummary, OnlinePayMethod } from '../shared/types'
import { loadSettings } from './data'
import type { Env } from './env'
import { fail, now, uid } from './lib'
import { sendPush } from './push'

/*
 * Online payments (payment gateway). In the demo the checkout is simulated: no real money moves.
 *
 * With a real gateway (Wompi, Mercado Pago…) the client pays inside the gateway's own widget and
 * the payment is recorded ONLY when the gateway's signed webhook confirms it. The browser is never
 * trusted to say "I paid": that is why this simulated route only exists with DEMO_MODE = "1".
 */

export const onlineEnabled = (env: Env) => env.DEMO_MODE === '1'

export const onlineMethodLabel: Record<OnlinePayMethod, string> = { nequi: 'Nequi', pse: 'PSE', card: 'Tarjeta', bancolombia: 'Botón Bancolombia' }
export const isOnlineMethod = (m: unknown): m is OnlinePayMethod => typeof m === 'string' && m in onlineMethodLabel

/** What the client can pay now: the pending deposit (if any) and everything still due. Null = nothing to pay. */
export function onlineOptions(a: AppointmentSummary, defaultDeposit: number) {
  if (a.complimentary || a.expectedTotal == null || !['pending', 'confirmed'].includes(a.status)) return null
  const balance = Math.max(0, a.expectedTotal - a.paid)
  if (!balance) return null
  const deposit = a.depositRequired && a.depositStatus === 'pending' ? Math.min(a.depositAmount ?? defaultDeposit, balance) : null
  return { balance, deposit }
}

const reference = () => `ALMA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

/**
 * Records an approved online payment: it counts as money received before the visit (like a deposit),
 * so at checkout the front desk only charges what is left. A paid appointment is confirmed on its own.
 */
export async function payOnline(env: Env, a: AppointmentSummary, option: 'deposit' | 'full', method: OnlinePayMethod, exec: ExecutionContext) {
  const settings = await loadSettings(env.DB)
  const opts = onlineOptions(a, settings.deposits.value) ?? fail(400, 'Esta cita no tiene pagos pendientes')
  const amount = option === 'deposit' ? (opts.deposit ?? fail(400, 'Esta cita no tiene abono pendiente')) : opts.balance
  const ref = reference()
  const ts = now()
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO payments (id, appointment_id, client_id, staff_id, kind, amount, tip, method, reference, note, paid_at, created_at) VALUES (?, ?, ?, ?, 'deposit', ?, 0, 'online', ?, ?, ?, ?)",
    ).bind(uid(), a.id, a.clientId, a.staffId, amount, ref, `Pago en línea · ${onlineMethodLabel[method]}`, ts, ts),
    env.DB.prepare(
      "UPDATE appointments SET deposit_required = 1, deposit_amount = ?, deposit_status = 'received', status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END, confirmed_at = COALESCE(confirmed_at, ?), updated_at = ? WHERE id = ?",
    ).bind(a.paid + amount, ts, ts, a.id),
  ])
  const what = amount < opts.balance ? 'el abono' : a.paid > 0 ? 'el resto de la cita' : 'la cita completa'
  exec.waitUntil(
    sendPush(
      env,
      {
        kind: 'payment',
        title: 'Pago en línea recibido 💳',
        body: `${a.clientName.split(' ')[0]} pagó ${formatMoney(amount)} (${what}) por ${onlineMethodLabel[method]} · ${formatShortDate(a.startsAt)}, ${formatTime(a.startsAt)}${a.staffName ? ` con ${a.staffName}` : ''}. La cita quedó confirmada.`,
        tag: `pay-${a.id}`,
      },
      'newBooking',
      { managers: true, staffId: a.staffId },
    ),
  )
  return { reference: ref, amount }
}
