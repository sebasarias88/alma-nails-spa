import { searchKey } from '../shared/phone'
import { formatShortDate, formatTime } from '../shared/format'
import { addDays, todayLocal } from '../shared/time'
import type { User } from '../shared/types'
import { createAppointment, loadCatalog, loadScheduleContext, loadSettings, slotsForDays } from './data'
import type { Env } from './env'
import { json } from './http'
import { fail, isManager, loadAppointments, now, uid } from './lib'
import { onlineOptions, payOnline } from './online'
import { notifyNewBooking } from './public'
import { morningSummary, sendPush } from './push'

/*
 * Demo tools (only when DEMO_MODE = "1", never in production): they act like a real client or the
 * daily schedule so the owner can watch notifications arrive during the presentation.
 */

const NAMES = ['Daniela Ospina', 'Luisa Fernanda Gil', 'Manuela Arango', 'Sara Quintero', 'Juliana Cardona', 'Isabella Restrepo', 'Paula Andrea Toro', 'Camila Henao', 'Mariana López', 'Valeria Giraldo']
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

export async function demoRoute(request: Request, env: Env, path: string, user: User, exec: ExecutionContext): Promise<Response> {
  if (env.DEMO_MODE !== '1') fail(404, 'Ruta no encontrada')
  if (!isManager(user)) fail(403, 'Solo la administración o recepción')
  const db = env.DB

  // A client books online, exactly like the public page does.
  if (path === 'simulate-booking' && request.method === 'POST') {
    const ctx = await loadScheduleContext(db)
    const catalog = await loadCatalog(db)
    const options = catalog.services.filter(s => s.active && s.bookableOnline && s.kind === 'service' && s.price && s.durationMin <= 100 && ['cat-hands', 'cat-feet', 'cat-care'].includes(s.categoryId))
    const service = pick(options)
    const days = Array.from({ length: 6 }, (_, i) => addDays(todayLocal(), i + 1))
    const slots = await slotsForDays(db, ctx, days, service.durationMin, { serviceIds: [service.id] })
    const day = days.find(d => slots[d]?.length)
    if (!day) fail(409, 'No hay espacios libres en los próximos días para simular una reserva')
    const time = pick(slots[day!].slice(0, 8))
    const name = pick(NAMES)
    const phone = `57310${String(Math.floor(1_000_000 + Math.random() * 8_999_999))}`
    const clientId = uid()
    await db
      .prepare("INSERT INTO clients (id, name, phone, source, search, created_at, updated_at) VALUES (?, ?, ?, 'online', ?, ?, ?)")
      .bind(clientId, name, phone, searchKey(`${name} ${phone}`), now(), now())
      .run()
    const staffChoice = Math.random() < 0.5 ? (ctx.staff.find(s => !s.serviceIds.length || s.serviceIds.includes(service.id))?.id ?? null) : null
    let a
    try {
      a = await createAppointment(db, ctx, { clientId, clientRule: 'inherit', services: [service], startsAt: time, source: 'online', status: 'pending', clientNote: 'Reserva de prueba hecha desde el demo', internalNote: null, staffId: staffChoice })
    } catch {
      a = await createAppointment(db, ctx, { clientId, clientRule: 'inherit', services: [service], startsAt: time, source: 'online', status: 'pending', clientNote: 'Reserva de prueba hecha desde el demo', internalNote: null })
    }
    exec.waitUntil(notifyNewBooking(env, a))
    return json(a)
  }

  // A client cancels from her appointment link.
  if (path === 'simulate-cancel' && request.method === 'POST') {
    const list = await loadAppointments(db, "a.status IN ('pending','confirmed') AND a.starts_at > ?", [now()])
    if (!list.length) fail(409, 'No hay citas próximas para cancelar')
    const a = pick(list.slice(0, 10))
    await db.prepare("UPDATE appointments SET status = 'cancelled', cancelled_by = 'client', cancel_reason = 'Cancelada por la clienta (demo)', updated_at = ? WHERE id = ?").bind(now(), a.id).run()
    await sendPush(
      env,
      { kind: 'cancel', title: 'Una clienta canceló', body: `${a.clientName} canceló su cita del ${formatShortDate(a.startsAt)}, ${formatTime(a.startsAt)}${a.staffName ? ` con ${a.staffName}` : ''}. El espacio quedó libre.`, tag: `cancel-${a.id}` },
      'cancelled',
      { managers: true, staffId: a.staffId },
    )
    return json({ ok: true })
  }

  // A client pays her upcoming appointment online (deposit if one is pending, otherwise all of it).
  if (path === 'simulate-payment' && request.method === 'POST') {
    const settings = await loadSettings(db)
    const list = (await loadAppointments(db, "a.status IN ('pending','confirmed') AND a.starts_at > ?", [now()])).filter(a => !a.paidOnline && onlineOptions(a, settings.deposits.value))
    if (!list.length) fail(409, 'No hay citas próximas con pagos pendientes')
    const a = pick(list.slice(0, 12))
    const opts = onlineOptions(a, settings.deposits.value)!
    const method = pick(['nequi', 'nequi', 'pse', 'card', 'bancolombia'] as const)
    const r = await payOnline(env, a, opts.deposit && Math.random() < 0.6 ? 'deposit' : 'full', method, exec)
    return json({ ...r, clientName: a.clientName })
  }

  // The 7 a. m. summary, now: one for the front desk and one for each artist with her own day.
  if (path === 'morning' && request.method === 'POST') {
    await morningSummary(env)
    return json({ ok: true })
  }

  return fail(404, 'Ruta no encontrada')
}
