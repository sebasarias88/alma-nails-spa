import { addDays, daysBetween, isValidDay, toIso, todayLocal } from '../shared/time'
import type { PaymentMethod, Product, ProductMovement, ProductSale, User } from '../shared/types'
import type { Env } from './env'
import { json } from './http'
import { fail, int, now, readBody, str, uid } from './lib'
import { sendPush } from './push'

/*
 * Products the spa sells at the front desk (cuticle oil, creams, gift kits…).
 * Every stock change leaves a movement; a purchase with a price is also an expense (shows in Dinero),
 * and a sale takes the units out of stock and counts as income. The artist or receptionist who
 * sold it earns her product commission (see team.ts).
 */

const METHODS: PaymentMethod[] = ['cash', 'nequi', 'daviplata', 'transfer', 'card', 'other']

const toProduct = (r: Record<string, unknown>): Product => ({
  id: r.id as string,
  name: r.name as string,
  brand: (r.brand as string) ?? null,
  category: (r.category as string) ?? null,
  sku: (r.sku as string) ?? null,
  price: r.price as number,
  cost: (r.cost as number) ?? null,
  stock: r.stock as number,
  minStock: r.min_stock as number,
  photoKey: (r.photo_key as string) ?? null,
  description: (r.description as string) ?? null,
  low: (r.min_stock as number) > 0 && (r.stock as number) <= (r.min_stock as number),
  soldLast30: (r.sold_30 as number) ?? 0,
})

const SELECT = `SELECT p.*, (SELECT COALESCE(SUM(-m.qty), 0) FROM product_movements m WHERE m.product_id = p.id AND m.reason = 'sale' AND m.at > ?) AS sold_30 FROM products p`

async function getProduct(db: D1Database, id: string) {
  const r = await db.prepare(`${SELECT} WHERE p.id = ? AND p.active = 1`).bind(toIso(addDays(todayLocal(), -30), 0), id).first<Record<string, unknown>>()
  return r ? toProduct(r) : fail(404, 'Producto no encontrado')
}

const money = (v: unknown, label: string) => {
  const n = int(v)
  if (n == null || n < 0 || n > 100_000_000) fail(400, `${label} no válido`)
  return n!
}
const units = (v: unknown, allowZero = false) => {
  const n = int(v)
  if (n == null || n < 0 || (!allowZero && n === 0) || n > 100_000) fail(400, 'Cantidad no válida')
  return n!
}

function fields(b: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  if ('name' in b) out.name = str(b.name, 80) ?? fail(400, 'Escribe el nombre del producto')
  if ('brand' in b) out.brand = str(b.brand, 60)
  if ('category' in b) out.category = str(b.category, 40)
  if ('sku' in b) out.sku = str(b.sku, 40)
  if ('price' in b) out.price = money(b.price, 'Precio')
  if ('cost' in b) out.cost = b.cost == null ? null : money(b.cost, 'Costo')
  if ('minStock' in b) out.min_stock = units(b.minStock ?? 0, true)
  if ('description' in b) out.description = str(b.description, 300)
  return out
}

async function loadSales(db: D1Database, where: string, binds: unknown[]): Promise<ProductSale[]> {
  const { results } = await db
    .prepare(
      `SELECT s.*, c.name AS client_name, st.name AS staff_name FROM product_sales s
       LEFT JOIN clients c ON c.id = s.client_id LEFT JOIN staff st ON st.id = s.staff_id
       WHERE ${where} ORDER BY s.sold_at DESC LIMIT 300`,
    )
    .bind(...binds)
    .all<Record<string, unknown>>()
  if (!results.length) return []
  const ids = results.map(r => r.id as string)
  // D1 allows at most 100 bound values per query: look the items up in chunks.
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += 90) chunks.push(ids.slice(i, i + 90))
  const items = {
    results: (
      await Promise.all(chunks.map(c => db.prepare(`SELECT * FROM product_sale_items WHERE sale_id IN (${c.map(() => '?').join(',')})`).bind(...c).all<Record<string, unknown>>()))
    ).flatMap(r => r.results),
  }
  return results.map(r => ({
    id: r.id as string,
    clientId: (r.client_id as string) ?? null,
    clientName: (r.client_name as string) ?? null,
    staffId: (r.staff_id as string) ?? null,
    staffName: (r.staff_name as string) ?? null,
    total: r.total as number,
    discount: r.discount as number,
    method: r.method as PaymentMethod,
    note: (r.note as string) ?? null,
    soldAt: r.sold_at as string,
    items: items.results.filter(i => i.sale_id === r.id).map(i => ({ productId: (i.product_id as string) ?? null, name: i.name as string, qty: i.qty as number, unitPrice: i.unit_price as number })),
  }))
}

export const salesInRange = (db: D1Database, fromIso: string, toIsoStr: string) => loadSales(db, 's.sold_at >= ? AND s.sold_at < ?', [fromIso, toIsoStr])

/** /api/admin/products/* and /api/admin/sales/* */
export async function productsRoute(request: Request, env: Env, path: string, user: User): Promise<Response | null> {
  const db = env.DB
  const method = request.method
  const url = new URL(request.url)

  if (path === 'products' && method === 'GET') {
    const { results } = await db.prepare(`${SELECT} WHERE p.active = 1 ORDER BY p.category, p.name COLLATE NOCASE`).bind(toIso(addDays(todayLocal(), -30), 0)).all<Record<string, unknown>>()
    return json(results.map(toProduct))
  }

  if (path === 'products' && method === 'POST') {
    const b = await readBody<Record<string, unknown>>(request)
    const f = fields({ price: 0, ...b })
    if (!f.name) fail(400, 'Escribe el nombre del producto')
    const id = uid()
    const ts = now()
    const stock = units(b.stock ?? 0, true)
    const cols = { id, ...f, stock, created_at: ts, updated_at: ts }
    const stmts = [db.prepare(`INSERT INTO products (${Object.keys(cols).join(',')}) VALUES (${Object.keys(cols).map(() => '?').join(',')})`).bind(...Object.values(cols))]
    if (stock > 0) stmts.push(db.prepare("INSERT INTO product_movements (id, product_id, qty, reason, note, at) VALUES (?, ?, ?, 'adjust', 'Cantidad inicial', ?)").bind(uid(), id, stock, ts))
    await db.batch(stmts)
    return json(await getProduct(db, id))
  }

  const m = /^products\/([\w-]+)(?:\/(purchase|movements))?$/.exec(path)
  if (m) {
    const [, id, action] = m
    const current = await getProduct(db, id)
    const ts = now()

    if (!action && method === 'PATCH') {
      const b = await readBody<Record<string, unknown>>(request)
      const f = fields(b)
      const stmts: D1PreparedStatement[] = []
      if ('stock' in b) {
        const stock = units(b.stock, true)
        if (stock !== current.stock) {
          f.stock = stock
          stmts.push(db.prepare("INSERT INTO product_movements (id, product_id, qty, reason, note, at) VALUES (?, ?, ?, 'adjust', ?, ?)").bind(uid(), id, stock - current.stock, str(b.note, 120) ?? 'Conteo', ts))
        }
      }
      if (Object.keys(f).length) {
        f.updated_at = ts
        stmts.unshift(db.prepare(`UPDATE products SET ${Object.keys(f).map(k => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...Object.values(f), id))
      }
      if (stmts.length) await db.batch(stmts)
      return json(await getProduct(db, id))
    }

    if (!action && method === 'DELETE') {
      await db.prepare('UPDATE products SET active = 0, updated_at = ? WHERE id = ?').bind(ts, id).run()
      return json({ ok: true })
    }

    if (action === 'purchase' && method === 'POST') {
      const b = await readBody<{ qty: number; total: number | null; note: string }>(request)
      const n = units(b.qty)
      const total = b.total == null ? null : money(b.total, 'Valor')
      const expenseId = total ? uid() : null
      const stmts: D1PreparedStatement[] = []
      if (expenseId)
        stmts.push(db.prepare("INSERT INTO expenses (id, category, description, amount, spent_at, created_at) VALUES (?, 'products', ?, ?, ?, ?)").bind(expenseId, `${current.name} (${n} und.)`, total, ts, ts))
      stmts.push(
        db.prepare('UPDATE products SET stock = stock + ?, cost = COALESCE(?, cost), updated_at = ? WHERE id = ?').bind(n, total ? Math.round(total / n) : null, ts, id),
        db.prepare("INSERT INTO product_movements (id, product_id, qty, reason, expense_id, note, at) VALUES (?, ?, ?, 'purchase', ?, ?, ?)").bind(uid(), id, n, expenseId, str(b.note, 200), ts),
      )
      await db.batch(stmts)
      return json(await getProduct(db, id))
    }

    if (action === 'movements' && method === 'GET') {
      const { results } = await db
        .prepare('SELECT m.*, e.amount AS expense_amount FROM product_movements m LEFT JOIN expenses e ON e.id = m.expense_id WHERE m.product_id = ? ORDER BY m.at DESC LIMIT 40')
        .bind(id)
        .all<Record<string, unknown>>()
      return json(
        results.map(
          (r): ProductMovement => ({ id: r.id as string, qty: r.qty as number, reason: r.reason as ProductMovement['reason'], note: (r.note as string) ?? null, at: r.at as string, expenseAmount: (r.expense_amount as number) ?? null }),
        ),
      )
    }
    return null
  }

  // ---- sales
  if (path === 'sales' && method === 'GET') {
    const from = url.searchParams.get('from') ?? todayLocal()
    const to = url.searchParams.get('to') ?? from
    if (!isValidDay(from) || !isValidDay(to) || daysBetween(from, to) < 0 || daysBetween(from, to) > 400) fail(400, 'Rango de fechas no válido')
    return json(await salesInRange(db, toIso(from, 0), toIso(addDays(to, 1), 0)))
  }

  if (path === 'sales' && method === 'POST') {
    const b = await readBody<{ items: { productId: string; qty: number }[]; clientId: string | null; staffId: string | null; appointmentId: string | null; discount: number; method: PaymentMethod; note: string }>(request)
    const items = Array.isArray(b.items) ? b.items.slice(0, 30) : []
    if (!items.length) fail(400, 'Agrega al menos un producto')
    if (!METHODS.includes(b.method as PaymentMethod)) fail(400, 'Elige cómo pagó')
    const merged = new Map<string, number>()
    for (const i of items) merged.set(String(i.productId), (merged.get(String(i.productId)) ?? 0) + units(i.qty))
    const ids = [...merged.keys()]
    const { results } = await db.prepare(`SELECT * FROM products WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<Record<string, unknown>>()
    if (results.length !== ids.length) fail(400, 'Algún producto ya no está disponible')
    for (const p of results) {
      const want = merged.get(p.id as string)!
      if (want > (p.stock as number)) fail(409, `Solo quedan ${p.stock} de “${p.name}”`)
    }
    const subtotal = results.reduce((s, p) => s + (p.price as number) * merged.get(p.id as string)!, 0)
    const discount = Math.min(subtotal, Math.max(0, int(b.discount) ?? 0))
    const staffId = str(b.staffId, 60) ?? user.staffId
    const clientId = str(b.clientId, 60)
    if (clientId && !(await db.prepare('SELECT 1 FROM clients WHERE id = ?').bind(clientId).first())) fail(400, 'Clienta no encontrada')
    const id = uid()
    const ts = now()
    const stmts: D1PreparedStatement[] = [
      db
        .prepare('INSERT INTO product_sales (id, client_id, staff_id, appointment_id, total, discount, method, note, sold_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, clientId, staffId, str(b.appointmentId, 60), subtotal - discount, discount, b.method, str(b.note, 200), ts, ts),
    ]
    for (const p of results) {
      const qty = merged.get(p.id as string)!
      stmts.push(
        db.prepare('INSERT INTO product_sale_items (sale_id, product_id, name, qty, unit_price, unit_cost) VALUES (?, ?, ?, ?, ?, ?)').bind(id, p.id, p.name, qty, p.price, p.cost ?? null),
        // The WHERE stock >= ? guard keeps stock from going negative if two sales race.
        db.prepare('UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?').bind(qty, ts, p.id, qty),
        db.prepare("INSERT INTO product_movements (id, product_id, qty, reason, sale_id, at) VALUES (?, ?, ?, 'sale', ?, ?)").bind(uid(), p.id, -qty, id, ts),
      )
    }
    await db.batch(stmts)
    const low = results.filter(p => (p.min_stock as number) > 0 && (p.stock as number) - merged.get(p.id as string)! <= (p.min_stock as number))
    if (low.length)
      await sendPush(env, { kind: 'stock', title: 'Producto por agotarse', body: `${low.map(p => `${p.name} (quedan ${(p.stock as number) - merged.get(p.id as string)!})`).join(', ')}. Toca para pedir más.`, url: '/app/inventario', tag: 'stock' })
    const [sale] = await loadSales(db, 's.id = ?', [id])
    return json(sale)
  }

  const sm = /^sales\/([\w-]+)$/.exec(path)
  if (sm && method === 'DELETE') {
    // Undo a sale typed by mistake: the units go back to stock.
    const [sale] = await loadSales(db, 's.id = ?', [sm[1]])
    if (!sale) fail(404, 'Venta no encontrada')
    const ts = now()
    const stmts: D1PreparedStatement[] = []
    for (const i of sale.items.filter(i => i.productId)) {
      stmts.push(
        db.prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?').bind(i.qty, ts, i.productId),
        db.prepare("INSERT INTO product_movements (id, product_id, qty, reason, note, at) VALUES (?, ?, ?, 'return', 'Venta anulada', ?)").bind(uid(), i.productId, i.qty, ts),
      )
    }
    stmts.push(db.prepare('DELETE FROM product_sales WHERE id = ?').bind(sm[1]))
    await db.batch(stmts)
    return json({ ok: true })
  }

  return null
}
