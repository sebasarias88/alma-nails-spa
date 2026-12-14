import { addDays, daysBetween, isValidDay, toIso, todayLocal } from '../shared/time'
import type { AppNotification, PaymentMethod, PayoutKind, PayrollRow, PayrollSummary, Staff, StaffPayout, User } from '../shared/types'
import { hashSecret } from './auth'
import { loadStaff } from './data'
import type { Env } from './env'
import { json } from './http'
import { fail, int, isManager, now, readBody, str, uid } from './lib'

/*
 * The team: who works at Alma, what each one does, how she is paid, and her login.
 * Payroll is computed from real data: completed appointments (what clients paid, without tips),
 * tips (100% for the artist), product sales she made, prorated salary, and payouts
 * (advances / bonuses / deductions / settlements). Nothing is stored twice.
 */

const METHODS: PaymentMethod[] = ['cash', 'nequi', 'daviplata', 'transfer', 'card', 'other']
const PAYOUT_KINDS: PayoutKind[] = ['advance', 'bonus', 'deduction', 'settlement']
const validEmail = (e: unknown): e is string => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
const pct = (v: unknown) => {
  const n = int(v)
  if (n == null || n < 0 || n > 100) fail(400, 'El porcentaje debe estar entre 0 y 100')
  return n!
}
const roundTo100 = (n: number) => Math.round(n / 100) * 100

function staffFields(b: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  if ('name' in b) out.name = str(b.name, 60) ?? fail(400, 'Escribe el nombre')
  if ('role' in b) out.role = ['owner', 'reception', 'artist'].includes(b.role as string) ? b.role : fail(400, 'Rol no válido')
  if ('title' in b) out.title = str(b.title, 80)
  if ('color' in b) out.color = typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color.toLowerCase() : '#8e3b2e'
  if ('phone' in b) out.phone = str(b.phone, 20)
  if ('bio' in b) out.bio = str(b.bio, 300)
  if ('payMode' in b) out.pay_mode = ['commission', 'salary', 'mixed'].includes(b.payMode as string) ? b.payMode : 'commission'
  if ('commissionPct' in b) out.commission_pct = pct(b.commissionPct)
  if ('productCommissionPct' in b) out.product_commission_pct = pct(b.productCommissionPct)
  if ('baseSalary' in b) {
    const n = int(b.baseSalary) ?? 0
    if (n < 0 || n > 50_000_000) fail(400, 'Salario no válido')
    out.base_salary = n
  }
  if ('takesBookings' in b) out.takes_bookings = b.takesBookings ? 1 : 0
  if ('serviceIds' in b) out.service_ids = JSON.stringify(Array.isArray(b.serviceIds) ? (b.serviceIds as unknown[]).filter(x => typeof x === 'string').slice(0, 200) : [])
  if ('workDays' in b) {
    const days = Array.isArray(b.workDays) ? [...new Set((b.workDays as unknown[]).filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort() : []
    out.work_days = JSON.stringify(days)
  }
  if ('active' in b) out.active = b.active ? 1 : 0
  if ('sort' in b) out.sort = int(b.sort) ?? 0
  return out
}

/** Hides pay details from anyone who is not the owner. */
export const publicTeam = (list: Staff[], user: User): Staff[] =>
  user.role === 'owner' ? list : list.map(s => ({ ...s, payMode: 'commission', commissionPct: 0, productCommissionPct: 0, baseSalary: 0, loginEmail: null, phone: isManager(user) ? s.phone : null }))

// ---------------------------------------------------------------- payroll

export async function computePayroll(db: D1Database, from: string, to: string, onlyStaffId?: string | null): Promise<PayrollSummary> {
  const a = toIso(from, 0)
  const b = toIso(addDays(to, 1), 0)
  // Salaries accrue day by day: a period that hasn't ended only counts the days worked so far.
  const today = todayLocal()
  const days = from > today ? 0 : daysBetween(from, to < today ? to : today) + 1
  const staff = (await loadStaff(db, { includeInactive: true })).filter(s => (onlyStaffId ? s.id === onlyStaffId : s.role !== 'owner'))
  const [services, sales, payouts, top, totals] = await Promise.all([
    db
      .prepare(
        `SELECT a.staff_id, COUNT(DISTINCT a.id) AS n, COALESCE(SUM(p.amount), 0) AS revenue, COALESCE(SUM(p.tip), 0) AS tips
         FROM appointments a LEFT JOIN payments p ON p.appointment_id = a.id
         WHERE a.status = 'completed' AND a.complimentary = 0 AND a.staff_id IS NOT NULL AND a.starts_at >= ? AND a.starts_at < ?
         GROUP BY a.staff_id`,
      )
      .bind(a, b)
      .all<{ staff_id: string; n: number; revenue: number; tips: number }>(),
    db.prepare('SELECT staff_id, COALESCE(SUM(total), 0) AS total FROM product_sales WHERE staff_id IS NOT NULL AND sold_at >= ? AND sold_at < ? GROUP BY staff_id').bind(a, b).all<{ staff_id: string; total: number }>(),
    db
      // Settlements belong to the period they pay (a fortnight paid on the 1st is last month's);
      // advances, bonuses and deductions count on the day they happened.
      .prepare(
        `SELECT p.*, s.name AS staff_name FROM staff_payouts p JOIN staff s ON s.id = p.staff_id
         WHERE (p.kind = 'settlement' AND p.period_from IS NOT NULL AND p.period_from >= ? AND p.period_to <= ?)
            OR ((p.kind != 'settlement' OR p.period_from IS NULL) AND p.paid_at >= ? AND p.paid_at < ?)
         ORDER BY p.paid_at DESC`,
      )
      .bind(from, to, a, b)
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT a.staff_id, aps.name, COUNT(*) AS n FROM appointment_services aps JOIN appointments a ON a.id = aps.appointment_id
         WHERE a.status = 'completed' AND aps.kind = 'service' AND a.starts_at >= ? AND a.starts_at < ? GROUP BY a.staff_id, aps.name ORDER BY n DESC`,
      )
      .bind(a, b)
      .all<{ staff_id: string; name: string; n: number }>(),
    db
      .prepare(
        "SELECT (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE paid_at >= ? AND paid_at < ?) + (SELECT COALESCE(SUM(total), 0) FROM product_sales WHERE sold_at >= ? AND sold_at < ?) AS revenue",
      )
      .bind(a, b, a, b)
      .first<{ revenue: number }>(),
  ])
  const payoutList: StaffPayout[] = payouts.results.map(p => ({
    id: p.id as string,
    staffId: p.staff_id as string,
    staffName: p.staff_name as string,
    kind: p.kind as PayoutKind,
    amount: p.amount as number,
    periodFrom: (p.period_from as string) ?? null,
    periodTo: (p.period_to as string) ?? null,
    method: p.method as PaymentMethod,
    note: (p.note as string) ?? null,
    paidAt: p.paid_at as string,
  }))
  const sumPayouts = (id: string, kind: PayoutKind) => payoutList.filter(p => p.staffId === id && p.kind === kind).reduce((s, p) => s + p.amount, 0)

  const rows: PayrollRow[] = staff
    .map(s => {
      const sv = services.results.find(r => r.staff_id === s.id)
      const sold = sales.results.find(r => r.staff_id === s.id)?.total ?? 0
      const revenue = sv?.revenue ?? 0
      const tips = sv?.tips ?? 0
      const commission = s.payMode === 'salary' ? 0 : roundTo100((revenue * s.commissionPct) / 100)
      const productCommission = roundTo100((sold * s.productCommissionPct) / 100)
      const salary = s.payMode === 'commission' ? 0 : roundTo100((s.baseSalary * days) / 30)
      const bonuses = sumPayouts(s.id, 'bonus')
      const deductions = sumPayouts(s.id, 'deduction')
      const earned = commission + tips + productCommission + salary + bonuses - deductions
      const advances = sumPayouts(s.id, 'advance')
      const settled = sumPayouts(s.id, 'settlement')
      return {
        staffId: s.id,
        name: s.name,
        color: s.color,
        role: s.role,
        payMode: s.payMode,
        commissionPct: s.commissionPct,
        productCommissionPct: s.productCommissionPct,
        appointments: sv?.n ?? 0,
        serviceRevenue: revenue,
        serviceCommission: commission,
        tips,
        productSales: sold,
        productCommission,
        salary,
        bonuses,
        deductions,
        earned,
        advances,
        settled,
        due: earned - advances - settled,
        topServices: top.results.filter(t => t.staff_id === s.id).slice(0, 3).map(t => ({ name: t.name, count: t.n })),
      }
    })
    .filter(r => onlyStaffId || staff.find(s => s.id === r.staffId)?.active || r.earned || r.advances || r.settled)

  return {
    from,
    to,
    rows,
    payouts: onlyStaffId ? payoutList.filter(p => p.staffId === onlyStaffId) : payoutList,
    totals: { revenue: totals?.revenue ?? 0, teamCost: rows.reduce((s, r) => s + r.earned, 0), due: rows.reduce((s, r) => s + Math.max(0, r.due), 0) },
  }
}

const range = (url: URL) => {
  const from = url.searchParams.get('from')
  const to = url.searchParams.get('to')
  if (!isValidDay(from) || !isValidDay(to) || daysBetween(from!, to!) < 0 || daysBetween(from!, to!) > 400) fail(400, 'Rango de fechas no válido')
  return { from: from!, to: to! }
}

// ---------------------------------------------------------------- routes

/** /api/admin/staff/*, /api/admin/payroll/*, /api/admin/me/*, /api/admin/notifications/* */
export async function teamRoute(request: Request, env: Env, path: string, user: User): Promise<Response | null> {
  const db = env.DB
  const method = request.method
  const url = new URL(request.url)

  // ---- staff
  if (path === 'staff' && method === 'GET') return json(publicTeam(await loadStaff(db, { includeInactive: user.role === 'owner' }), user))

  if (path === 'staff' && method === 'POST') {
    const f = staffFields({ role: 'artist', payMode: 'commission', commissionPct: 45, productCommissionPct: 10, ...(await readBody<Record<string, unknown>>(request)) })
    if (!f.name) fail(400, 'Escribe el nombre')
    const id = uid()
    const top = await db.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM staff').first<{ s: number }>()
    const cols = { id, sort: top?.s ?? 1, ...f, created_at: now(), updated_at: now() }
    await db.prepare(`INSERT INTO staff (${Object.keys(cols).join(',')}) VALUES (${Object.keys(cols).map(() => '?').join(',')})`).bind(...Object.values(cols)).run()
    return json({ id })
  }

  let m = /^staff\/([\w-]+)$/.exec(path)
  if (m && method === 'PATCH') {
    const f = staffFields(await readBody<Record<string, unknown>>(request))
    if (!Object.keys(f).length) return json({ ok: true })
    if (f.active === 0) {
      const upcoming = await db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE staff_id = ? AND status IN ('pending','confirmed') AND starts_at > ?").bind(m[1], now()).first<{ n: number }>()
      if (upcoming?.n) fail(409, `Tiene ${upcoming.n} ${upcoming.n === 1 ? 'cita próxima' : 'citas próximas'}. Pásalas a otra persona antes de desactivarla.`)
    }
    f.updated_at = now()
    await db.prepare(`UPDATE staff SET ${Object.keys(f).map(k => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...Object.values(f), m[1]).run()
    if (f.active === 0) await db.prepare('UPDATE users SET active = 0 WHERE staff_id = ?').bind(m[1]).run()
    return json({ ok: true })
  }

  // Login for a team member: creates or resets her account. The owner tells her the password in person.
  m = /^staff\/([\w-]+)\/account$/.exec(path)
  if (m && method === 'PUT') {
    const b = await readBody<{ email: string; password: string | null }>(request)
    const s = await db.prepare('SELECT id, name, role FROM staff WHERE id = ?').bind(m[1]).first<{ id: string; name: string; role: User['role'] }>()
    if (!s) fail(404, 'Persona no encontrada')
    if (!validEmail(b.email)) fail(400, 'Escribe un correo válido')
    const email = (b.email as string).toLowerCase()
    const taken = await db.prepare('SELECT staff_id FROM users WHERE email = ?').bind(email).first<{ staff_id: string | null }>()
    if (taken && taken.staff_id !== s!.id) fail(409, 'Ese correo ya lo usa otra cuenta')
    const existing = await db.prepare('SELECT id FROM users WHERE staff_id = ?').bind(s!.id).first<{ id: string }>()
    if (existing) {
      const stmts = [db.prepare('UPDATE users SET email = ?, name = ?, role = ?, active = 1 WHERE id = ?').bind(email, s!.name, s!.role, existing.id)]
      if (b.password) {
        if (b.password.length < 8) fail(400, 'La contraseña debe tener 8 o más caracteres')
        stmts.push(db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashSecret(b.password), existing.id))
        // New password: close her open sessions (e.g. a lost phone).
        stmts.push(db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(existing.id))
      }
      await db.batch(stmts)
    } else {
      if (!b.password || b.password.length < 8) fail(400, 'La contraseña debe tener 8 o más caracteres')
      await db
        .prepare('INSERT INTO users (id, name, email, password_hash, role, staff_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(uid(), s!.name, email, await hashSecret(b.password!), s!.role, s!.id, now())
        .run()
    }
    return json({ ok: true })
  }
  if (m && method === 'DELETE') {
    const u = await db.prepare('SELECT id, role FROM users WHERE staff_id = ?').bind(m[1]).first<{ id: string; role: string }>()
    if (u?.id === user.id) fail(400, 'No puedes quitarte tu propio acceso')
    await db.prepare('UPDATE users SET active = 0 WHERE staff_id = ?').bind(m[1]).run()
    await db.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE staff_id = ?)').bind(m[1]).run()
    return json({ ok: true })
  }

  // ---- payroll (owner)
  if (path === 'payroll' && method === 'GET') {
    const { from, to } = range(url)
    return json(await computePayroll(db, from, to))
  }

  if (path === 'payroll/payouts' && method === 'POST') {
    const b = await readBody<{ staffId: string; kind: PayoutKind; amount: number; method: PaymentMethod; note: string; periodFrom: string; periodTo: string; day: string }>(request)
    const s = await db.prepare('SELECT id FROM staff WHERE id = ?').bind(String(b.staffId)).first()
    if (!s) fail(400, 'Elige a la persona')
    if (!PAYOUT_KINDS.includes(b.kind as PayoutKind)) fail(400, 'Tipo de pago no válido')
    const amount = int(b.amount)
    if (!amount || amount <= 0 || amount > 100_000_000) fail(400, 'Escribe el valor')
    const day = isValidDay(b.day) ? b.day! : todayLocal()
    await db
      .prepare('INSERT INTO staff_payouts (id, staff_id, kind, amount, period_from, period_to, method, note, paid_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(uid(), b.staffId, b.kind, amount, isValidDay(b.periodFrom) ? b.periodFrom : null, isValidDay(b.periodTo) ? b.periodTo : null, METHODS.includes(b.method as PaymentMethod) ? b.method : 'cash', str(b.note, 200), toIso(day, 12 * 60), now())
      .run()
    return json({ ok: true })
  }

  m = /^payroll\/payouts\/([\w-]+)$/.exec(path)
  if (m && method === 'DELETE') {
    await db.prepare('DELETE FROM staff_payouts WHERE id = ?').bind(m[1]).run()
    return json({ ok: true })
  }

  // ---- me (any signed-in person): her own earnings
  if (path === 'me/earnings' && method === 'GET') {
    if (!user.staffId) return json(null)
    const { from, to } = range(url)
    const data = await computePayroll(db, from, to, user.staffId)
    return json({ ...data, row: data.rows[0] ?? null })
  }

  // ---- notifications (bell)
  if (path === 'notifications' && method === 'GET') {
    const visible = isManager(user) ? '1 = 1' : "(n.audience = 'all' OR n.staff_id = ?)"
    const binds = isManager(user) ? [] : [user.staffId ?? '-']
    const [list, read] = await Promise.all([
      db.prepare(`SELECT n.* FROM notifications n WHERE ${visible} ORDER BY n.created_at DESC LIMIT 40`).bind(...binds).all<Record<string, unknown>>(),
      db.prepare('SELECT last_read_at FROM notification_reads WHERE user_id = ?').bind(user.id).first<{ last_read_at: string }>(),
    ])
    const last = read?.last_read_at ?? ''
    const items: AppNotification[] = list.results.map(n => ({
      id: n.id as string,
      kind: n.kind as string,
      title: n.title as string,
      body: n.body as string,
      url: (n.url as string) ?? null,
      createdAt: n.created_at as string,
      unread: (n.created_at as string) > last,
    }))
    return json({ items, unread: items.filter(i => i.unread).length })
  }

  if (path === 'notifications/read' && method === 'POST') {
    await db.prepare('INSERT INTO notification_reads (user_id, last_read_at) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET last_read_at = excluded.last_read_at').bind(user.id, now()).run()
    return json({ ok: true })
  }

  return null
}
