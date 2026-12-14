/**
 * Demo data for the presentation (never for a real client's database).
 *   pnpm demo          → creates local notification keys (first time), wipes the LOCAL database,
 *                        runs the migrations and loads this data.
 *   pnpm demo:remote   → applies the migrations on Cloudflare and RELOADS the demo data there: it
 *                        clears the previous demo data (clients, appointments, money…) so the dates
 *                        are relative to today again. Team accounts, sessions and push devices stay.
 *
 * Everything is relative to "now", so the demo always looks alive: today's agenda is half done,
 * the last two months have real-looking income, and payroll has commissions and advances.
 * Writes .wrangler/demo-seed.sql and runs it against the LOCAL D1 database only.
 */
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { webcrypto } from 'node:crypto'

const sh = (args, opts = {}) => {
  const r = spawnSync('pnpm', args, { stdio: 'inherit', ...opts, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

const REMOTE = process.argv.includes('--remote')

// ---------------------------------------------------------------- 1. local secrets (.dev.vars, ignored by git)
// Web Push keys only for this computer, plus DEMO_MODE so the demo tools and one-tap logins show up.
if (!REMOTE) {
  const vars = existsSync('.dev.vars') ? readFileSync('.dev.vars', 'utf8') : ''
  let next = vars
  if (!/^VAPID_PRIVATE_KEY=/m.test(vars)) {
    const keys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const privateJwk = await webcrypto.subtle.exportKey('jwk', keys.privateKey)
    const publicKey = Buffer.from(new Uint8Array(await webcrypto.subtle.exportKey('raw', keys.publicKey))).toString('base64url')
    next += `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY='${JSON.stringify(privateJwk)}'\n`
    console.log('🔑 Llaves de notificaciones creadas para este computador (.dev.vars).')
  }
  if (!/^DEMO_MODE=/m.test(next)) next += 'DEMO_MODE=1\n'
  if (next !== vars) writeFileSync('.dev.vars', next)
}

// ---------------------------------------------------------------- 2. fresh local database
if (REMOTE) {
  sh(['wrangler', 'd1', 'migrations', 'apply', 'DB', '--remote'], { input: 'y\n', stdio: ['pipe', 'inherit', 'inherit'] })
} else {
  rmSync('.wrangler/state/v3/d1', { recursive: true, force: true })
  sh(['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local'], { input: 'y\n', stdio: ['pipe', 'inherit', 'inherit'] })
}

// ---------------------------------------------------------------- helpers

const rnd = Math.random
const pick = list => list[Math.floor(rnd() * list.length)]
const chance = p => rnd() < p
const q = v => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const insert = (table, row) => `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(q).join(', ')});`
const id = () => randomUUID()
const token = () => randomBytes(18).toString('base64url')
const hash = pw => {
  const salt = randomBytes(16)
  return `100000$${salt.toString('hex')}$${pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex')}`
}

// Colombia is UTC−5 all year.
const OFFSET = 5 * 60
const nowMs = Date.now()
const localNow = new Date(nowMs - OFFSET * 60_000)
const todayStr = localNow.toISOString().slice(0, 10)
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const weekday = day => new Date(`${day}T12:00:00Z`).getUTCDay()
const iso = (day, min) => new Date(Date.parse(`${day}T00:00:00Z`) + (min + OFFSET) * 60_000).toISOString()
const nowIso = new Date(nowMs).toISOString()

const sql = []
const out = row => sql.push(row)

// Remote: clear the previous demo data (children first, for the foreign keys). Accounts stay.
if (REMOTE)
  for (const t of ['notification_reads', 'notifications', 'appointment_photos', 'appointment_services', 'message_log', 'payments', 'product_sale_items', 'product_movements', 'product_sales', 'waitlist', 'visits', 'staff_payouts', 'expenses', 'other_income', 'supply_movements', 'time_off', 'appointments', 'clients'])
    out(`DELETE FROM ${t};`)

// ---------------------------------------------------------------- catalog (mirrors migrations/0002)

const services = {
  'svc-semi': ['Semipermanente', 45000, 60],
  'svc-rubber': ['Semipermanente + base rubber', 55000, 75],
  'svc-dipping': ['Dipping sobre uña natural', 60000, 90],
  'svc-dip-cat': ['Dipping + ojo de gato', 70000, 100],
  'svc-softgel': ['Soft gel', 85000, 120],
  'svc-presson': ['Press on', 75000, 90],
  'svc-polygel': ['Poligel', 95000, 150],
  'svc-classic': ['Manicure tradicional', 25000, 45],
  'svc-pedi': ['Pedicure spa', 45000, 60],
  'svc-pedi-semi': ['Pedicure spa + semipermanente', 55000, 75],
  'svc-combo': ['Combo manos y pies semipermanente', 90000, 135],
  'svc-hand-spa': ['Spa de manos con parafina', 35000, 40],
  'svc-feet-ritual': ['Ritual de pies cansados', 50000, 60],
  'svc-men-hands': ['Manicure caballero', 30000, 40],
  'svc-men-feet': ['Pedicure caballero', 40000, 50],
  'svc-kids': ['Manicure niñas', 20000, 30],
  'svc-kids-spa': ['Mini spa niñas', 38000, 50],
}
const addons = { 'add-removal': ['Retiro de semipermanente o dipping', 8000, 15], 'add-french': ['Francés', 8000, 15], 'add-design': ['Diseño a mano', 10000, 20], 'add-tortoise': ['Efecto carey', 12000, 20], 'add-cateye': ['Efecto ojo de gato', 10000, 10], 'add-crystals': ['Cristales o aplicaciones', 8000, 10] }

const staff = [
  { id: 'stf-jaritza', name: 'Jaritza', days: [1, 2, 3, 4, 5, 6], weights: { 'svc-semi': 3, 'svc-rubber': 4, 'svc-dipping': 4, 'svc-dip-cat': 2, 'svc-softgel': 1, 'svc-presson': 1, 'svc-polygel': 1 }, addons: ['add-tortoise', 'add-design', 'add-removal', 'add-french'] },
  { id: 'stf-valentina', name: 'Valentina', days: [1, 2, 3, 4, 5, 6], weights: { 'svc-softgel': 4, 'svc-presson': 3, 'svc-polygel': 2, 'svc-semi': 2, 'svc-rubber': 2, 'svc-dipping': 1 }, addons: ['add-french', 'add-crystals', 'add-cateye', 'add-removal'] },
  { id: 'stf-sofia', name: 'Sofía', days: [2, 3, 4, 5, 6], weights: { 'svc-pedi': 4, 'svc-pedi-semi': 4, 'svc-combo': 2, 'svc-semi': 2, 'svc-hand-spa': 1, 'svc-feet-ritual': 1, 'svc-men-hands': 1, 'svc-men-feet': 1, 'svc-kids': 1, 'svc-kids-spa': 1 }, addons: ['add-removal', 'add-french'] },
]
const weighted = w => {
  const list = Object.entries(w).flatMap(([k, n]) => Array(n).fill(k))
  return pick(list)
}
const hoursFor = day => (weekday(day) === 0 ? null : weekday(day) === 6 ? [480, 1080] : [480, 1140])

// ---------------------------------------------------------------- team accounts

const DEMO_PASSWORD = 'alma2026'
const users = [
  { id: 'usr-owner', name: 'Administración Alma', email: 'admin@almanails.demo', role: 'owner', staff_id: 'stf-owner' },
  { id: 'usr-mariana', name: 'Mariana', email: 'recepcion@almanails.demo', role: 'reception', staff_id: 'stf-mariana' },
  { id: 'usr-jaritza', name: 'Jaritza', email: 'jaritza@almanails.demo', role: 'artist', staff_id: 'stf-jaritza' },
  { id: 'usr-valentina', name: 'Valentina', email: 'valentina@almanails.demo', role: 'artist', staff_id: 'stf-valentina' },
  { id: 'usr-sofia', name: 'Sofía', email: 'sofia@almanails.demo', role: 'artist', staff_id: 'stf-sofia' },
]
const pwHash = hash(DEMO_PASSWORD)
for (const u of users) out(insert('users', { ...u, password_hash: pwHash, created_at: nowIso }).replace('INSERT INTO', 'INSERT OR IGNORE INTO'))

// ---------------------------------------------------------------- clients

const first = ['Laura', 'Daniela', 'Valentina', 'Natalia', 'Carolina', 'Paula', 'Juliana', 'Manuela', 'Sara', 'María José', 'Ana María', 'Luisa', 'Camila', 'Isabella', 'Mariana', 'Andrea', 'Lina', 'Catalina', 'Tatiana', 'Diana', 'Alejandra', 'Melissa', 'Sofía', 'Viviana', 'Lorena', 'Gabriela', 'Estefanía', 'Yuliana', 'Angélica', 'Marcela']
const last = ['Ospina', 'Gómez', 'Restrepo', 'Cardona', 'Giraldo', 'Arango', 'Quintero', 'Henao', 'Londoño', 'Toro', 'Marín', 'Valencia', 'Ramírez', 'Jaramillo', 'Zuluaga', 'Salazar', 'Mejía', 'Castaño', 'Duque', 'Aristizábal']
const men = ['Andrés Felipe Gómez', 'Santiago Marín', 'Julián Duque', 'Carlos Andrés Toro']
const kids = ['Emilia Restrepo (niña)', 'Antonella Cardona (niña)']
const notes = ['Le gusta la forma almendrada', 'Piel sensible: no usar removedor fuerte', 'Prefiere tonos nude y chocolate', 'Siempre pide francés fino', 'Viene con su hija', 'Le encanta el efecto carey', 'Uñas débiles: sugerir base rubber', null, null, null, null]
const clients = []
const usedNames = new Set()
const usedPhones = new Set()
const phone = () => {
  let p
  do p = `57${pick(['300', '301', '310', '311', '312', '313', '314', '315', '316', '317', '318', '320', '321', '322'])}${String(Math.floor(1_000_000 + rnd() * 8_999_999))}`
  while (usedPhones.has(p))
  usedPhones.add(p)
  return p
}
const search = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
function addClient(name, opts = {}) {
  const c = {
    id: id(),
    name,
    phone: phone(),
    birthday: chance(0.6) ? `${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}` : null,
    notes: opts.notes ?? pick(notes),
    tags: JSON.stringify(opts.tags ?? (chance(0.25) ? ['Frecuente'] : [])),
    preferred_staff_id: opts.staff ?? (chance(0.6) ? pick(staff).id : null),
    source: chance(0.45) ? 'online' : 'admin',
    created_at: iso(addDays(todayStr, -90 - Math.floor(rnd() * 200)), 600),
    updated_at: nowIso,
  }
  c.search = search(`${c.name} ${c.phone}`)
  clients.push(c)
  out(insert('clients', c))
  return c
}
while (clients.length < 52) {
  const n = `${pick(first)} ${pick(last)}`
  if (usedNames.has(n)) continue
  usedNames.add(n)
  addClient(n)
}
// A birthday this week and a VIP for the demo.
clients[0].birthday = `${addDays(todayStr, 2).slice(5)}`
out(`UPDATE clients SET birthday = '${clients[0].birthday}', tags = '["VIP","Frecuente"]', notes = 'Clienta VIP: siempre con Jaritza, le encanta el carey' WHERE id = '${clients[0].id}';`)
const menClients = men.map(n => addClient(n, { notes: 'Caballero', staff: 'stf-sofia', tags: ['Caballero'] }))
const kidClients = kids.map(n => addClient(n, { notes: 'Viene con su mamá', staff: 'stf-sofia', tags: ['Niña'] }))

// ---------------------------------------------------------------- appointments

const methods = ['cash', 'cash', 'nequi', 'nequi', 'nequi', 'transfer', 'card', 'daviplata']
const nowLocalMin = localNow.getUTCHours() * 60 + localNow.getUTCMinutes()
let apptCount = 0
const completedForPhotos = []
const BUFFER = 10

function clientFor(st, svc) {
  if (svc.startsWith('svc-men')) return pick(menClients)
  if (svc.startsWith('svc-kids')) return pick(kidClients)
  const pref = clients.filter(c => c.preferred_staff_id === st.id)
  return chance(0.7) && pref.length ? pick(pref) : pick(clients.slice(0, 52))
}

function appointment(day, startMin, st, svcId, status, opts = {}) {
  const [name, price, dur] = services[svcId]
  const lines = [{ id: svcId, name, kind: 'service', price, dur }]
  if (chance(0.35)) {
    const a = pick(st.addons)
    lines.push({ id: a, name: addons[a][0], kind: 'addon', price: addons[a][1], dur: addons[a][2] })
  }
  const duration = lines.reduce((n, l) => n + l.dur, 0)
  const total = lines.reduce((n, l) => n + l.price, 0)
  const client = opts.client ?? clientFor(st, svcId)
  const aid = id()
  // Some upcoming online bookings were paid in full through the payment gateway.
  const prepaid = !!opts.prepaid
  const online = prepaid || chance(0.45)
  const createdAt = iso(addDays(day, -1 - Math.floor(rnd() * 6)), 600 + Math.floor(rnd() * 500))
  const a = {
    id: aid,
    client_id: client.id,
    staff_id: st.id,
    staff_requested: client.preferred_staff_id === st.id ? 1 : 0,
    starts_at: iso(day, startMin),
    ends_at: iso(day, startMin + duration + BUFFER),
    status,
    source: online ? 'online' : 'admin',
    expected_total: total,
    client_note: online && chance(0.3) ? pick(['Quiero un diseño como el de su Instagram', 'Tonos nude por favor', 'Llego 5 minutos tarde', 'Es para un matrimonio']) : null,
    internal_note: opts.note ?? null,
    complimentary: 0,
    deposit_required: opts.deposit || prepaid ? 1 : 0,
    deposit_amount: prepaid ? total : opts.deposit ? Math.round((total * 0.3) / 1000) * 1000 : null,
    deposit_status: prepaid ? 'received' : opts.deposit ? (opts.depositReceived ? 'received' : 'pending') : 'none',
    public_token: token(),
    cancel_reason: status === 'cancelled' ? pick(['Se le presentó un viaje', 'Está enferma', 'Cambió de día']) : null,
    cancelled_by: status === 'cancelled' ? pick(['client', 'owner']) : null,
    confirmed_at: ['confirmed', 'arrived', 'completed', 'no_show'].includes(status) ? createdAt : null,
    completed_at: status === 'completed' ? iso(day, startMin + duration) : null,
    created_at: createdAt,
    updated_at: nowIso,
  }
  out(insert('appointments', a))
  lines.forEach((l, i) => out(insert('appointment_services', { appointment_id: aid, service_id: l.id, name: l.name, kind: l.kind, price: l.price, duration_min: l.dur, sort: i })))
  if (a.deposit_status === 'received') {
    const gateway = prepaid || (online && chance(0.6))
    out(
      insert('payments', {
        id: id(),
        appointment_id: aid,
        client_id: client.id,
        staff_id: st.id,
        kind: 'deposit',
        amount: a.deposit_amount,
        tip: 0,
        method: gateway ? 'online' : 'nequi',
        reference: gateway ? `ALMA-${randomBytes(3).toString('hex').toUpperCase()}` : null,
        note: gateway ? `Pago en línea · ${pick(['Nequi', 'Nequi', 'PSE', 'Tarjeta', 'Botón Bancolombia'])}` : null,
        paid_at: createdAt,
        created_at: createdAt,
      }),
    )
  }
  if (status === 'completed') {
    const paid = total - (a.deposit_status === 'received' ? a.deposit_amount : 0)
    const tip = chance(0.3) ? pick([5000, 5000, 10000, 3000]) : 0
    const at = iso(day, startMin + duration)
    out(insert('payments', { id: id(), appointment_id: aid, client_id: client.id, staff_id: st.id, kind: 'service', amount: paid, tip, method: pick(methods), note: null, paid_at: at, created_at: at }))
    completedForPhotos.push({ aid, client: client.id, svcId, day })
    if (chance(0.7)) out(insert('message_log', { id: id(), template: 'reminderDayBefore', client_id: client.id, appointment_id: aid, sent_at: iso(addDays(day, -1), 1080) }))
  }
  if (['confirmed', 'pending'].includes(status) && day === addDays(todayStr, 1) && chance(0.4))
    out(insert('message_log', { id: id(), template: 'reminderDayBefore', client_id: client.id, appointment_id: aid, sent_at: nowIso }))
  apptCount++
  return { duration }
}

for (let offset = -62; offset <= 16; offset++) {
  const day = addDays(todayStr, offset)
  const hours = hoursFor(day)
  if (!hours) continue
  const isToday = offset === 0
  for (const st of staff) {
    if (!st.days.includes(weekday(day))) continue
    // Future days fill up less the further they are.
    const fill = offset < 0 ? 0.9 : offset === 0 ? 0.85 : offset <= 3 ? 0.65 : offset <= 8 ? 0.4 : 0.2
    let t = hours[0] + (chance(0.4) ? 30 : 0)
    while (t < hours[1] - 45) {
      if (!chance(fill)) {
        t += 30
        continue
      }
      const svc = weighted(st.weights)
      const dur = services[svc][2] + 20
      if (t + dur > hours[1]) {
        t += 30
        continue
      }
      let status
      if (offset < 0) status = chance(0.9) ? 'completed' : chance(0.5) ? 'no_show' : 'cancelled'
      else if (isToday) status = t + dur <= nowLocalMin ? 'completed' : t <= nowLocalMin ? 'arrived' : chance(0.85) ? 'confirmed' : 'pending'
      else status = chance(0.78) ? 'confirmed' : chance(0.8) ? 'pending' : 'cancelled'
      const dec = day >= '2026-12-15' && day <= '2026-12-31' && offset > 0
      const { duration } = appointment(day, t, st, svc, status, { deposit: dec && chance(0.6), depositReceived: chance(0.6), prepaid: offset >= 0 && status === 'confirmed' && chance(0.15) })
      t += duration + BUFFER
      t = Math.ceil(t / 30) * 30
    }
  }
}

// Result photos on some completed appointments (the stored photos are the real ones bundled in /public).
const photoKeys = ['static/work-tortoise', 'static/work-nude-french-snow', 'static/work-burgundy-french-line', 'static/work-red-classic', 'static/work-christmas-bow', 'static/work-white-french-dandelion', 'static/work-deep-cherry']
for (const p of completedForPhotos.filter(() => chance(0.12))) out(insert('appointment_photos', { id: id(), appointment_id: p.aid, client_id: p.client, r2_key: pick(photoKeys), kind: 'result', bytes: null, created_at: iso(p.day, 1000) }))

// Staff blocks: lunch for everyone today, Valentina off on a day next week.
for (const st of staff) out(insert('time_off', { id: id(), staff_id: st.id, starts_at: iso(addDays(todayStr, 3), 750), ends_at: iso(addDays(todayStr, 3), 780), kind: 'lunch', note: 'Almuerzo', created_at: nowIso }))
out(insert('time_off', { id: id(), staff_id: 'stf-valentina', starts_at: iso(addDays(todayStr, 9), 0), ends_at: iso(addDays(todayStr, 10), 0), kind: 'day_off', note: 'Cita médica', created_at: nowIso }))
out(insert('time_off', { id: id(), staff_id: null, starts_at: iso('2026-12-25', 0), ends_at: iso('2026-12-26', 0), kind: 'day_off', note: 'Navidad: Alma cerrado', created_at: nowIso }))

// ---------------------------------------------------------------- products sold at the front desk

const products = [
  ['prd-oil', 'Aceite de cutícula almendras', 25000, 9000],
  ['prd-cream', 'Crema de manos karité', 30000, 12000],
  ['prd-kit', 'Kit mini spa de regalo', 45000, 18000],
  ['prd-file', 'Lima de cristal', 15000, 5000],
  ['prd-candle', 'Vela aromática Alma', 38000, 15000],
  ['prd-strength', 'Fortalecedor de uñas', 28000, 11000],
  ['prd-scrub', 'Exfoliante de pies menta', 32000, 13000],
  ['prd-giftcard', 'Tarjeta de regalo $100.000', 100000, 0],
]
const sellers = ['stf-mariana', 'stf-mariana', 'stf-jaritza', 'stf-valentina', 'stf-sofia']
for (let offset = -60; offset <= 0; offset++) {
  const day = addDays(todayStr, offset)
  if (!hoursFor(day)) continue
  const n = offset === 0 ? 2 : Math.floor(rnd() * (offset > -20 ? 4 : 3))
  for (let i = 0; i < n; i++) {
    const minute = offset === 0 ? Math.min(nowLocalMin - 20, 500 + i * 40) : 540 + Math.floor(rnd() * 540)
    if (offset === 0 && minute < 480) continue
    const sid = id()
    const items = [pick(products)]
    if (chance(0.3)) items.push(pick(products.filter(p => p !== items[0])))
    const total = items.reduce((s, p) => s + p[2], 0)
    const at = iso(day, minute)
    out(insert('product_sales', { id: sid, client_id: chance(0.6) ? pick(clients).id : null, staff_id: pick(sellers), appointment_id: null, total, discount: 0, method: pick(methods), note: null, sold_at: at, created_at: at }))
    for (const p of items) {
      out(insert('product_sale_items', { sale_id: sid, product_id: p[0], name: p[1], qty: 1, unit_price: p[2], unit_cost: p[3] }))
      out(insert('product_movements', { id: id(), product_id: p[0], qty: -1, reason: 'sale', sale_id: sid, expense_id: null, note: null, at }))
    }
  }
}

// ---------------------------------------------------------------- expenses

const monthStart = todayStr.slice(0, 8) + '01'
const prevMonth = new Date(Date.parse(`${monthStart}T12:00:00Z`) - 5 * 864e5).toISOString().slice(0, 8) + '01'
for (const m of [prevMonth, monthStart]) {
  out(insert('expenses', { id: id(), category: 'rent', description: 'Arriendo local 11 Brisas de Laureles', amount: 2200000, spent_at: iso(m, 600), created_at: nowIso }))
  out(insert('expenses', { id: id(), category: 'utilities', description: 'Energía, agua e internet', amount: 480000, spent_at: iso(addDays(m, 4), 600), created_at: nowIso }))
  out(insert('expenses', { id: id(), category: 'supplies', description: 'Pedido Distribuidora Nails Pro (esmaltes, top, base rubber)', amount: 650000, spent_at: iso(addDays(m, 2), 600), created_at: nowIso }))
  out(insert('expenses', { id: id(), category: 'supplies', description: 'Desechables y bioseguridad', amount: 180000, spent_at: iso(addDays(m, 6), 600), created_at: nowIso }))
  out(insert('expenses', { id: id(), category: 'products', description: 'Reposición aceites, cremas y kits de regalo', amount: 420000, spent_at: iso(addDays(m, 3), 600), created_at: nowIso }))
  out(insert('expenses', { id: id(), category: 'other', description: 'Publicidad Instagram y fotos', amount: 150000, spent_at: iso(addDays(m, 5), 600), created_at: nowIso }))
}
out(insert('expenses', { id: id(), category: 'equipment', description: 'Lámpara UV/LED nueva (puesto 3)', amount: 340000, spent_at: iso(addDays(todayStr, -9), 600), created_at: nowIso }))

// ---------------------------------------------------------------- payroll: settled fortnights and this month's advances

const fortnights = []
for (let d = prevMonth; d < monthStart; d = addDays(d, 1)) if (d.endsWith('-01') || d.endsWith('-16')) fortnights.push(d)
for (const f of fortnights) {
  const end = f.endsWith('-01') ? f.slice(0, 8) + '15' : addDays(monthStart, -1)
  for (const [sid, amount] of [['stf-jaritza', 1450000], ['stf-valentina', 1520000], ['stf-sofia', 1180000], ['stf-mariana', 750000]])
    out(insert('staff_payouts', { id: id(), staff_id: sid, kind: 'settlement', amount: amount + Math.floor(rnd() * 20) * 10000, period_from: f, period_to: end, method: 'transfer', note: 'Pago de quincena', expense_id: null, paid_at: iso(addDays(end, 1), 600), created_at: nowIso }))
}
out(insert('staff_payouts', { id: id(), staff_id: 'stf-jaritza', kind: 'advance', amount: 200000, period_from: null, period_to: null, method: 'nequi', note: 'Vale', expense_id: null, paid_at: iso(addDays(todayStr, -4), 700), created_at: nowIso }))
out(insert('staff_payouts', { id: id(), staff_id: 'stf-sofia', kind: 'advance', amount: 150000, period_from: null, period_to: null, method: 'cash', note: 'Vale', expense_id: null, paid_at: iso(addDays(todayStr, -2), 700), created_at: nowIso }))
out(insert('staff_payouts', { id: id(), staff_id: 'stf-valentina', kind: 'bonus', amount: 100000, period_from: null, period_to: null, method: 'cash', note: 'Bono por meta de soft gel', expense_id: null, paid_at: iso(addDays(todayStr, -6), 700), created_at: nowIso }))

// ---------------------------------------------------------------- waitlist, notifications, visits

out(insert('waitlist', { id: id(), name: 'Natalia Zuluaga', phone: phone(), day: addDays(todayStr, 1), service_ids: '["svc-softgel"]', note: 'Cualquier hora en la tarde', status: 'waiting', created_at: nowIso }))
out(insert('waitlist', { id: id(), name: 'Gabriela Mejía', phone: phone(), day: addDays(todayStr, 5), service_ids: '["svc-pedi-semi"]', note: null, status: 'waiting', created_at: nowIso }))

const notes2 = [
  ['booking', 'Nueva reserva 🤎', `${pick(first)} · Dipping sobre uña natural · mañana, 3:00 p. m. · con Jaritza (la pidió)`, 'staff', 'stf-jaritza', 35],
  ['stock', 'Producto por agotarse', 'Fortalecedor de uñas (quedan 3). Toca para pedir más.', 'managers', null, 120],
  ['booking', 'Nueva reserva 🤎', `${pick(first)} · Pedicure spa + semipermanente · ${addDays(todayStr, 2).slice(8)} dic., 10:00 a. m. · con Sofía`, 'staff', 'stf-sofia', 260],
  ['summary', 'Hoy hay citas en Alma ☀️', 'La agenda de hoy ya está lista. La primera es a las 8:00 a. m.', 'managers', null, 30],
  ['cancel', 'Una clienta canceló', `${pick(first)} ${pick(last)} canceló su cita de mañana con Valentina. El espacio quedó libre.`, 'staff', 'stf-valentina', 400],
]
for (const [kind, title, body, audience, staffId, minsAgo] of notes2)
  out(insert('notifications', { id: id(), kind, title, body, url: '/app', audience, staff_id: staffId, created_at: new Date(nowMs - minsAgo * 60_000).toISOString() }))

const sources = ['instagram', 'instagram', 'instagram', 'instagram', 'whatsapp', 'whatsapp', 'google', 'direct', 'facebook', 'tiktok']
const cities = [['Armenia', 'Quindío'], ['Armenia', 'Quindío'], ['Armenia', 'Quindío'], ['Calarcá', 'Quindío'], ['Circasia', 'Quindío'], ['Montenegro', 'Quindío'], ['Pereira', 'Risaralda'], ['La Tebaida', 'Quindío']]
const sections = ['trabajos', 'servicios', 'equipo', 'estudio', 'horario']
for (let offset = -29; offset <= 0; offset++) {
  const day = addDays(todayStr, offset)
  const visitors = 18 + Math.floor(rnd() * 30) + (weekday(day) === 1 ? 10 : 0)
  for (let v = 0; v < visitors; v++) {
    const visitor = randomBytes(10).toString('hex')
    const source = pick(sources)
    const [city, region] = pick(cities)
    const device = chance(0.86) ? 'mobile' : chance(0.5) ? 'desktop' : 'tablet'
    const at = iso(day, 420 + Math.floor(rnd() * 900))
    const ev = (event, detail = null) => out(insert('visits', { at, day, visitor, event, path: '/', detail, source, city, region, country: 'CO', device }))
    ev('page_view')
    for (const s of sections) if (chance(0.55)) ev('section', s)
    if (chance(0.35)) {
      ev('booking_open')
      if (chance(0.8)) ev('booking_services', weighted(staff[0].weights))
      if (chance(0.6)) ev('booking_day')
      if (chance(0.5)) ev('booking_time')
      if (chance(0.35)) ev('booking_done')
    }
    if (chance(0.12)) ev('whatsapp', 'hero')
    if (chance(0.05)) ev('directions')
  }
}

// ---------------------------------------------------------------- write & run

mkdirSync('.wrangler', { recursive: true })
writeFileSync('.wrangler/demo-seed.sql', sql.join('\n') + '\n')
console.log(`Datos de demo: ${clients.length} clientas, ${apptCount} citas, ${sql.length} filas.`)
// The SQL output is thousands of lines: keep only errors on screen.
sh(['wrangler', 'd1', 'execute', 'DB', REMOTE ? '--remote' : '--local', '--file=.wrangler/demo-seed.sql', ...(REMOTE ? ['--yes'] : [])], { stdio: ['ignore', 'ignore', 'inherit'] })
console.log(REMOTE ? `
✅ Datos de demo cargados en Cloudflare. Entra a tu-dominio/app con estas cuentas (contraseña: ${DEMO_PASSWORD}):` : `
✅ Demo lista. Corre "pnpm dev" y entra a http://localhost:5173/app con cualquiera de estas cuentas (contraseña: ${DEMO_PASSWORD}):
   Dueña:        admin@almanails.demo
   Recepción:    recepcion@almanails.demo
   Manicuristas: jaritza@almanails.demo · valentina@almanails.demo · sofia@almanails.demo
`)
