import { formatShortDate, formatTime } from '../shared/format'
import { addDays, toIso, todayLocal } from '../shared/time'
import type { NotificationSettings, User } from '../shared/types'
import { loadSettings } from './data'
import type { Env } from './env'
import { json } from './http'
import { fail, loadAppointments, now, readBody, str, uid } from './lib'
import { buildPushRequest } from './webpush'

/*
 * Web Push to the team's installed app (free, no third-party service).
 * The browser's push service (Apple for iPhone) delivers it with the normal notification sound.
 * Keys: VAPID_PUBLIC_KEY (public var) + VAPID_PRIVATE_KEY (secret), created by `pnpm setup:push`.
 */

export interface PushMessage {
  title: string
  body: string
  url?: string
  tag?: string
  /** Number shown on the app icon (pending reservations). */
  badge?: number
}

export const pushConfigured = (env: Env) => !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY)

async function pendingCount(db: D1Database) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE status = 'pending' AND ends_at > ?").bind(now()).first<{ n: number }>())?.n ?? 0
}

/** Who gets a notice: managers (owner + reception) and/or one artist. */
export interface NotifyTarget {
  managers?: boolean
  staffId?: string | null
}

/**
 * Saves the notice in the in-app notification center (the bell) and pushes it to the phones of
 * the people it concerns. Dead subscriptions are removed. Returns how many devices got it.
 */
export async function sendPush(env: Env, msg: PushMessage & { kind?: string }, kind?: keyof NotificationSettings, target: NotifyTarget = { managers: true }): Promise<number> {
  if (kind) {
    const settings = await loadSettings(env.DB)
    if (!settings.notifications[kind]) return 0
  }
  const managers = target.managers !== false
  await env.DB.prepare('INSERT INTO notifications (id, kind, title, body, url, audience, staff_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(uid(), msg.kind ?? kind ?? 'info', msg.title, msg.body, msg.url ?? null, target.staffId ? 'staff' : managers ? 'managers' : 'all', target.staffId ?? null, now())
    .run()
  if (!pushConfigured(env)) return 0
  const { results } = await env.DB.prepare(
    `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth FROM push_subscriptions ps JOIN users u ON u.id = ps.user_id
     WHERE u.active = 1 AND ((? = 1 AND u.role IN ('owner','reception')) OR (u.staff_id IS NOT NULL AND u.staff_id = ?))`,
  )
    .bind(managers ? 1 : 0, target.staffId ?? '-')
    .all<{ id: string; endpoint: string; p256dh: string; auth: string }>()
  if (!results.length) return 0
  const owner = await env.DB.prepare("SELECT email FROM users WHERE role = 'owner' LIMIT 1").first<{ email: string }>()
  const badge = msg.badge ?? (await pendingCount(env.DB))
  const privateJWK = JSON.parse(env.VAPID_PRIVATE_KEY!) as JsonWebKey
  let sent = 0
  await Promise.all(
    results.map(async sub => {
      try {
        const req = await buildPushRequest({
          privateJwk: privateJWK,
          subscription: sub,
          payload: { title: msg.title, body: msg.body, url: msg.url ?? '/app', tag: msg.tag ?? null, badge },
          subject: `mailto:${owner?.email ?? 'admin@example.com'}`,
          ttl: 6 * 3600,
          urgency: 'high',
        })
        const res = await fetch(req.endpoint, { method: 'POST', headers: req.headers, body: req.body })
        if (res.status === 404 || res.status === 410) await env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(sub.id).run()
        else if (res.ok) sent++
        else console.warn('Push rejected', res.status, await res.text().catch(() => ''))
      } catch (e) {
        console.error('Push failed', e)
      }
    }),
  )
  return sent
}

// ---------------------------------------------------------------- admin routes

export async function pushRoute(request: Request, env: Env, path: string, user: User): Promise<Response> {
  if (path === 'key' && request.method === 'GET') return json({ publicKey: env.VAPID_PUBLIC_KEY ?? null, configured: pushConfigured(env) })

  if (path === 'subscribe' && request.method === 'POST') {
    const b = await readBody<{ endpoint: string; keys: { p256dh: string; auth: string }; device: string }>(request)
    const endpoint = str(b.endpoint, 1000)
    if (!endpoint || !/^https:\/\//.test(endpoint) || !b.keys?.p256dh || !b.keys?.auth) fail(400, 'Suscripción no válida')
    await env.DB.prepare(
      'INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, device, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device',
    )
      .bind(uid(), user.id, endpoint, String(b.keys!.p256dh).slice(0, 200), String(b.keys!.auth).slice(0, 100), str(b.device, 120), now())
      .run()
    return json({ ok: true })
  }

  if (path === 'unsubscribe' && request.method === 'POST') {
    const b = await readBody<{ endpoint: string }>(request)
    await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(String(b.endpoint ?? '')).run()
    return json({ ok: true })
  }

  if (path === 'test' && request.method === 'POST') {
    if (!pushConfigured(env)) fail(503, 'Las notificaciones aún no están configuradas en el servidor (falta correr pnpm setup:push).')
    const sent = await sendPush(env, { kind: 'test', title: 'Alma Nails Spa 🤎', body: `¡Listo, ${user.name.split(' ')[0]}! Así te van a llegar los avisos de nuevas reservas.`, tag: 'test' }, undefined, user.role === 'artist' ? { managers: false, staffId: user.staffId } : { managers: true })
    if (!sent) fail(400, 'No hay ningún celular con notificaciones activas, o el aviso no se pudo entregar.')
    return json({ sent })
  }

  if (path === 'devices' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT endpoint, device, created_at FROM push_subscriptions WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all()
    return json(results)
  }

  return fail(404, 'Ruta no encontrada')
}

// ---------------------------------------------------------------- scheduled (cron, UTC)

/** 7 a. m.: one summary for the front desk and one for each artist with her own day. */
export async function morningSummary(env: Env) {
  const day = todayLocal()
  const list = await loadAppointments(env.DB, "a.starts_at >= ? AND a.starts_at < ? AND a.status IN ('pending','confirmed','arrived')", [toIso(day, 0), toIso(addDays(day, 1), 0)])
  const low = (await env.DB.prepare('SELECT name FROM supplies WHERE active = 1 AND min_stock > 0 AND stock <= min_stock UNION ALL SELECT name FROM products WHERE active = 1 AND min_stock > 0 AND stock <= min_stock').all<{ name: string }>()).results.map(r => r.name)
  const lowText = low.length ? ` Se está acabando: ${low.slice(0, 3).join(', ')}${low.length > 3 ? '…' : ''}.` : ''
  await sendPush(
    env,
    {
      kind: 'summary',
      title: `Hoy hay ${list.length} ${list.length === 1 ? 'cita' : 'citas'} en Alma ☀️`,
      body: list.length ? `La primera: ${list[0].clientName.split(' ')[0]} a las ${formatTime(list[0].startsAt)} con ${list[0].staffName ?? 'el equipo'}.${lowText}` : `Día libre de citas por ahora.${lowText}`,
      tag: 'morning',
    },
    'morningSummary',
  )
  const byStaff = new Map<string, typeof list>()
  for (const a of list) if (a.staffId) byStaff.set(a.staffId, [...(byStaff.get(a.staffId) ?? []), a])
  for (const [staffId, mine] of byStaff)
    await sendPush(
      env,
      { kind: 'summary', title: `Hoy tienes ${mine.length} ${mine.length === 1 ? 'cita' : 'citas'} ☀️`, body: `Empiezas a las ${formatTime(mine[0].startsAt)} con ${mine[0].clientName.split(' ')[0]} (${mine[0].services[0]?.name ?? 'servicio'}).`, tag: 'morning-me' },
      'morningSummary',
      { managers: false, staffId },
    )
}

/**
 * One cron ("0 12,15,19,23 * * *" UTC) = 7 a. m., 10 a. m., 2 p. m. and 6 p. m. in Colombia.
 */
export async function scheduled(env: Env, cron: string, at: Date) {
  void cron
  const hourCo = (at.getUTCHours() + 24 - 5) % 24
  const day = todayLocal()
  if (hourCo === 7) await morningSummary(env)
  if (hourCo === 10 || hourCo === 14 || hourCo === 18) {
    const n = await pendingCount(env.DB)
    if (n) await sendPush(env, { title: `Tienes ${n} ${n === 1 ? 'reserva' : 'reservas'} por confirmar`, body: 'Ábrelas para confirmarlas y avisarle a cada clienta.', tag: 'pending' }, 'pendingReminder')
  }
  if (hourCo === 18) {
    const tomorrow = addDays(day, 1)
    const list = await loadAppointments(env.DB, "a.starts_at >= ? AND a.starts_at < ? AND a.status IN ('pending','confirmed')", [toIso(tomorrow, 0), toIso(addDays(tomorrow, 1), 0)])
    const missing = list.filter(a => !a.messages.includes('reminderDayBefore')).length
    if (list.length && missing)
      await sendPush(
        env,
        { title: `Mañana tienes ${list.length} ${list.length === 1 ? 'cita' : 'citas'}`, body: `Toca para enviar ${missing === 1 ? 'el recordatorio' : `los ${missing} recordatorios`} por WhatsApp (${formatShortDate(toIso(tomorrow, 12 * 60))}).`, tag: 'evening' },
        'eveningReminder',
      )
  }
}
