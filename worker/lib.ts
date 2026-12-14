import type { AppointmentServiceLine, AppointmentStatus, AppointmentSummary, Category, Client, DepositStatus, PublicStaff, Service, Staff, TimeOff, User, WorkingRange } from '../shared/types'

export const uid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()

/** Random URL-safe token (public appointment links). */
export function token(bytes = 18): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes))
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** Error with an HTTP status and a message that is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export const fail = (status: number, message: string): never => {
  throw new HttpError(status, message)
}

export async function readBody<T>(request: Request): Promise<Partial<T>> {
  const text = await request.text()
  if (text.length > 100_000) fail(413, 'Solicitud demasiado grande')
  try {
    return (text ? JSON.parse(text) : {}) as Partial<T>
  } catch {
    return fail(400, 'Datos no válidos')
  }
}

export const str = (v: unknown, max = 500): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t ? t.slice(0, max) : null
}

export const int = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

// ---------------------------------------------------------------- row mappers

type Row = Record<string, unknown>

export const toCategory = (r: Row): Category => ({ id: r.id as string, name: r.name as string, sort: r.sort as number, active: !!r.active })

export const toService = (r: Row): Service => ({
  id: r.id as string,
  categoryId: r.category_id as string,
  kind: r.kind as Service['kind'],
  name: r.name as string,
  description: (r.description as string) ?? null,
  price: (r.price as number) ?? null,
  durationMin: r.duration_min as number,
  durationConfirmed: !!r.duration_confirmed,
  retouchDays: (r.retouch_days as number) ?? null,
  bookableOnline: !!r.bookable_online,
  depositRule: r.deposit_rule as Service['depositRule'],
  active: !!r.active,
  sort: r.sort as number,
})

export const toRange = (r: Row): WorkingRange => ({ id: r.id as string, weekday: r.weekday as number, startMin: r.start_min as number, endMin: r.end_min as number })

export const toTimeOff = (r: Row): TimeOff => ({
  id: r.id as string,
  startsAt: r.starts_at as string,
  endsAt: r.ends_at as string,
  kind: r.kind as TimeOff['kind'],
  note: (r.note as string) ?? null,
  staffId: (r.staff_id as string) ?? null,
})

const parseList = <T>(v: unknown, fallback: T[]): T[] => {
  try {
    const out = JSON.parse(String(v ?? ''))
    return Array.isArray(out) ? out : fallback
  } catch {
    return fallback
  }
}

export const toStaff = (r: Row): Staff => ({
  id: r.id as string,
  name: r.name as string,
  role: r.role as Staff['role'],
  title: (r.title as string) ?? null,
  color: (r.color as string) || '#8e3b2e',
  phone: (r.phone as string) ?? null,
  bio: (r.bio as string) ?? null,
  photoKey: (r.photo_key as string) ?? null,
  payMode: r.pay_mode as Staff['payMode'],
  commissionPct: (r.commission_pct as number) ?? 0,
  productCommissionPct: (r.product_commission_pct as number) ?? 0,
  baseSalary: (r.base_salary as number) ?? 0,
  takesBookings: !!r.takes_bookings,
  serviceIds: parseList<string>(r.service_ids, []),
  workDays: parseList<number>(r.work_days, [1, 2, 3, 4, 5, 6]),
  active: !!r.active,
  sort: (r.sort as number) ?? 0,
  loginEmail: (r.login_email as string) ?? null,
})

export const toPublicStaff = (s: Staff): PublicStaff => ({ id: s.id, name: s.name, title: s.title, color: s.color, bio: s.bio, photoKey: s.photoKey, serviceIds: s.serviceIds, workDays: s.workDays })

/** True when the artist does every one of these catalog services. */
export const doesServices = (s: Staff, serviceIds: (string | null)[]) => !s.serviceIds.length || serviceIds.every(id => !id || s.serviceIds.includes(id))

export const isManager = (u: User) => u.role === 'owner' || u.role === 'reception'

/** SQL filter so an artist only ever sees her own appointments. */
export const ownScope = (u: User, alias = 'a'): { sql: string; binds: unknown[] } =>
  u.role === 'artist' ? { sql: ` AND ${alias}.staff_id = ?`, binds: [u.staffId ?? '-'] } : { sql: '', binds: [] }

export const toClient = (r: Row): Client => ({
  id: r.id as string,
  name: r.name as string,
  phone: r.phone as string,
  birthday: (r.birthday as string) ?? null,
  notes: (r.notes as string) ?? null,
  tags: JSON.parse((r.tags as string) || '[]') as string[],
  depositRule: r.deposit_rule as Client['depositRule'],
  preferredStaffId: (r.preferred_staff_id as string) ?? null,
  source: r.source as Client['source'],
  createdAt: r.created_at as string,
})

/** Loads appointments with client, service lines, paid total and sent messages. */
export async function loadAppointments(db: D1Database, where: string, binds: unknown[], order = 'a.starts_at ASC'): Promise<AppointmentSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT a.*, c.name AS client_name, c.phone AS client_phone, st.name AS staff_name, st.color AS staff_color,
        (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.appointment_id = a.id) AS paid,
        (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.appointment_id = a.id AND p.method = 'online') AS paid_online,
        (SELECT COUNT(*) FROM appointment_photos ph WHERE ph.appointment_id = a.id AND ph.kind = 'reference') AS reference_photos
       FROM appointments a JOIN clients c ON c.id = a.client_id LEFT JOIN staff st ON st.id = a.staff_id
       WHERE ${where} ORDER BY ${order} LIMIT 500`,
    )
    .bind(...binds)
    .all<Row>()
  if (!results.length) return []
  const ids = results.map(r => r.id as string)
  // D1 allows at most 100 bound values per query: look the lines up in chunks.
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += 90) chunks.push(ids.slice(i, i + 90))
  const inChunks = async (sql: (marks: string) => string) =>
    (await Promise.all(chunks.map(c => db.prepare(sql(c.map(() => '?').join(','))).bind(...c).all<Row>()))).flatMap(r => r.results)
  const [lineRows, msgRows] = await Promise.all([
    inChunks(m => `SELECT * FROM appointment_services WHERE appointment_id IN (${m}) ORDER BY sort`),
    inChunks(m => `SELECT appointment_id, template FROM message_log WHERE appointment_id IN (${m})`),
  ])
  const lines = { results: lineRows }
  const msgs = { results: msgRows }
  return results.map(r => ({
    id: r.id as string,
    clientId: r.client_id as string,
    clientName: r.client_name as string,
    clientPhone: r.client_phone as string,
    staffId: (r.staff_id as string) ?? null,
    staffName: (r.staff_name as string) ?? null,
    staffColor: (r.staff_color as string) ?? null,
    staffRequested: !!r.staff_requested,
    startsAt: r.starts_at as string,
    endsAt: r.ends_at as string,
    status: r.status as AppointmentStatus,
    source: r.source as 'admin' | 'online',
    expectedTotal: (r.expected_total as number) ?? null,
    depositRequired: !!r.deposit_required,
    depositAmount: (r.deposit_amount as number) ?? null,
    depositStatus: r.deposit_status as DepositStatus,
    clientNote: (r.client_note as string) ?? null,
    internalNote: (r.internal_note as string) ?? null,
    referencePhotos: (r.reference_photos as number) ?? 0,
    complimentary: !!r.complimentary,
    publicToken: r.public_token as string,
    paid: (r.paid as number) ?? 0,
    paidOnline: (r.paid_online as number) ?? 0,
    services: lines.results
      .filter(l => l.appointment_id === r.id)
      .map(
        (l): AppointmentServiceLine => ({
          serviceId: (l.service_id as string) ?? null,
          name: l.name as string,
          kind: l.kind as 'service' | 'addon',
          price: (l.price as number) ?? null,
          durationMin: l.duration_min as number,
        }),
      ),
    messages: msgs.results.filter(m => m.appointment_id === r.id).map(m => m.template as string),
  }))
}
