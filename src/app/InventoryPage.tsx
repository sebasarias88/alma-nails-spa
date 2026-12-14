import { useQuery } from '@tanstack/react-query'
import { Check, History, Minus, PackagePlus, Pencil, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatMoney, formatShortDate, formatTime } from '@shared/format'
import { addDays, startOfWeek, todayLocal } from '@shared/time'
import type { ClientListItem, PaymentMethod, Product, ProductMovement, ProductSale } from '@shared/types'
import { api } from '@/lib/api'
import { useAction, useProducts, useRole, useSales, useBootstrap } from '@/lib/queries'
import { Amount, Button, Card, cx, EmptyState, ErrorBox, Field, IconButton, MoneyInput, Picker, SectionTitle, Segmented, Sheet, Skeleton, SkeletonList, TextArea, TextInput } from '@/components/ui'
import { ClientPicker } from './pickers'
import { methodLabel } from './status'
import { SuppliesPanel } from './SuppliesPage'

/*
 * Front desk: sell products (oils, creams, gift kits), keep their stock, the team's supplies,
 * and the day's sales. Every sale takes units out of stock and counts in Dinero; the person
 * who sold it earns her product commission in Nómina.
 */

type Tab = 'sell' | 'products' | 'supplies' | 'sales'
const productKeys = [['products'], ['sales'], ['today'], ['money'], ['payroll'], ['notifications']]

export function InventoryPage() {
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('inventory-tab') as Tab) || 'sell')
  const change = (t: Tab) => {
    sessionStorage.setItem('inventory-tab', t)
    setTab(t)
  }
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-4xl leading-tight font-semibold">Inventario y caja</h1>
        <p className="mt-1 text-muted">Vende productos en recepción, mira lo que queda y lo que se vendió.</p>
      </div>
      <div className="lg:max-w-xl">
        <Segmented
          label="Sección"
          value={tab}
          onChange={change}
          options={[
            { value: 'sell', label: 'Vender' },
            { value: 'products', label: 'Productos' },
            { value: 'supplies', label: 'Insumos' },
            { value: 'sales', label: 'Ventas' },
          ]}
        />
      </div>
      {tab === 'sell' && <SellPanel onDone={() => change('sales')} />}
      {tab === 'products' && <ProductsPanel />}
      {tab === 'supplies' && <SuppliesPanel />}
      {tab === 'sales' && <SalesPanel />}
    </div>
  )
}

// ---------------------------------------------------------------- sell (POS)

const METHODS: PaymentMethod[] = ['cash', 'nequi', 'transfer', 'card', 'daviplata']

function SellPanel({ onDone }: { onDone: () => void }) {
  const products = useProducts()
  const boot = useBootstrap()
  const { user } = useRole()
  const [cart, setCart] = useState<Record<string, number>>({})
  const [client, setClient] = useState<ClientListItem | null>(null)
  const [withClient, setWithClient] = useState(false)
  const [pickedSeller, setSeller] = useState<string | null>(null)
  // Whoever is signed in sold it, unless another person is chosen.
  const seller = pickedSeller ?? user?.staffId ?? null
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [discount, setDiscount] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const list = (products.data ?? []).filter(p => !q || `${p.name} ${p.brand ?? ''} ${p.category ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  const lines = (products.data ?? []).filter(p => cart[p.id])
  const subtotal = lines.reduce((s, p) => s + p.price * cart[p.id], 0)
  const total = Math.max(0, subtotal - (discount ?? 0))
  const add = (p: Product, n: number) => setCart(c => ({ ...c, [p.id]: Math.max(0, Math.min(p.stock, (c[p.id] ?? 0) + n)) }))
  const team = (boot.data?.staff ?? []).filter(s => s.active && s.role !== 'owner')

  const sell = useAction(
    () =>
      api<ProductSale>('admin/sales', {
        body: { items: lines.map(p => ({ productId: p.id, qty: cart[p.id] })), clientId: client?.id ?? null, staffId: seller, method, discount: discount ?? 0 },
      }),
    {
      invalidate: productKeys,
      success: r => `Venta registrada: ${formatMoney(r.total)} en ${methodLabel[r.method].toLowerCase()}`,
      onSuccess: () => {
        setCart({})
        setClient(null)
        setWithClient(false)
        setDiscount(null)
        onDone()
      },
    },
  )

  if (products.isPending) return <SkeletonList rows={4} />
  if (products.isError) return <ErrorBox message="No se pudieron cargar los productos." onRetry={() => products.refetch()} />

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <section className="flex flex-col gap-3">
        <TextInput value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar producto…" aria-label="Buscar producto" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map(p => {
            const n = cart[p.id] ?? 0
            return (
              <li key={p.id} className={cx('flex flex-col rounded-card bg-surface p-3 ring-1 transition-shadow', n ? 'ring-2 ring-clay' : 'ring-nude/60')}>
                <button type="button" disabled={!p.stock} onClick={() => add(p, 1)} className="flex flex-1 flex-col items-start text-left disabled:opacity-50">
                  <span className="text-xs tracking-wide text-muted uppercase">{p.category}</span>
                  <span className="mt-0.5 leading-snug font-semibold">{p.name}</span>
                  <span className="mt-auto pt-2 font-semibold text-clay tabular-nums">{formatMoney(p.price)}</span>
                  <span className={cx('text-xs', p.low ? 'font-semibold text-danger' : 'text-muted')}>{p.stock ? `Quedan ${p.stock}` : 'Agotado'}</span>
                </button>
                {n > 0 && (
                  <div className="mt-2 flex items-center justify-between rounded-full bg-blush p-1">
                    <IconButton label="Quitar uno" className="size-8" onClick={() => add(p, -1)}>
                      <Minus className="size-4" />
                    </IconButton>
                    <span className="font-semibold tabular-nums">{n}</span>
                    <IconButton label="Agregar uno" className="size-8" disabled={n >= p.stock} onClick={() => add(p, 1)}>
                      <Plus className="size-4" />
                    </IconButton>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <Card className="flex flex-col gap-4 lg:sticky lg:top-8">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <ShoppingBag className="size-5 text-clay" /> Venta
        </h2>
        {lines.length ? (
          <ul className="flex flex-col gap-1.5 text-sm">
            {lines.map(p => (
              <li key={p.id} className="flex justify-between gap-2">
                <span>
                  {cart[p.id]} × {p.name}
                </span>
                <span className="tabular-nums">{formatMoney(p.price * cart[p.id])}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Toca los productos para agregarlos.</p>
        )}
        {withClient || client ? (
          <Field label="Clienta (opcional)">
            <ClientPicker value={client} onChange={setClient} />
          </Field>
        ) : (
          <Button variant="secondary" size="sm" className="self-start" onClick={() => setWithClient(true)}>
            Asociar a una clienta (opcional)
          </Button>
        )}
        <Field label="¿Quién vendió?" hint="Gana su comisión por venta de productos." htmlFor="seller">
          <Picker id="seller" label="¿Quién vendió?" value={seller} onChange={setSeller} options={team.map(s => ({ value: s.id, label: s.name, hint: s.title ?? undefined }))} placeholder="Elegir persona" />
        </Field>
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold">¿Cómo pagó?</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Medio de pago">
            {METHODS.map(m => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cx('h-10 rounded-full px-4 text-sm font-semibold ring-1', method === m ? 'bg-clay text-white ring-clay' : 'bg-surface ring-nude')}
              >
                {methodLabel[m].split(' /')[0]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Descuento (opcional)" htmlFor="discount">
          <MoneyInput id="discount" value={discount} onChange={setDiscount} />
        </Field>
        <div className="flex items-end justify-between border-t border-nude/70 pt-3">
          <span className="text-muted">Total</span>
          <span className="font-display text-3xl font-semibold tabular-nums">{formatMoney(total)}</span>
        </div>
        <Button size="lg" block icon={<Check className="size-5" />} disabled={!lines.length} loading={sell.isPending} onClick={() => sell.mutate(undefined)}>
          Cobrar venta
        </Button>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- products

function ProductsPanel() {
  const products = useProducts()
  const { isOwner } = useRole()
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [restock, setRestock] = useState<Product | null>(null)
  const [history, setHistory] = useState<Product | null>(null)
  const [filter, setFilter] = useState<'all' | 'low'>('all')
  const data = products.data ?? []
  const low = data.filter(p => p.low)
  const value = data.reduce((s, p) => s + p.stock * (p.cost ?? 0), 0)
  const list = filter === 'low' ? low : data
  const groups = useMemo(() => [...new Set(list.map(p => p.category ?? 'Otros'))], [list])

  if (products.isPending) return <SkeletonList rows={5} />
  if (products.isError) return <ErrorBox message="No se pudieron cargar los productos." onRetry={() => products.refetch()} />
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:max-w-3xl">
        <Card>
          <p className="text-sm text-muted">Productos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{data.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Por agotarse</p>
          <p className={cx('mt-1 text-2xl font-semibold tabular-nums', low.length > 0 && 'text-danger')}>{low.length}</p>
        </Card>
        {isOwner && (
          <Card className="col-span-2 sm:col-span-1">
            <p className="text-sm text-muted">Valor en bodega (costo)</p>
            <Amount value={formatMoney(value)} className="mt-1 leading-8 font-semibold" />
          </Card>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button icon={<PackagePlus className="size-4" />} onClick={() => setEditing('new')}>
          Nuevo producto
        </Button>
        <div className="w-56">
          <Segmented
            label="Filtro"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'low', label: `Por agotarse (${low.length})` },
            ]}
          />
        </div>
      </div>
      {!list.length ? (
        <EmptyState title={filter === 'low' ? 'Nada por agotarse' : 'Sin productos'}>{filter === 'low' ? 'Todo tiene buen stock.' : 'Agrega lo que vendes en recepción.'}</EmptyState>
      ) : (
        groups.map(g => (
          <section key={g}>
            <SectionTitle>{g}</SectionTitle>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list
                .filter(p => (p.category ?? 'Otros') === g)
                .map(p => (
                  <li key={p.id} className="flex flex-col gap-3 rounded-card bg-surface p-4 ring-1 ring-nude/60">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-sm text-muted">
                          {[p.brand, p.sku].filter(Boolean).join(' · ')}
                          {p.soldLast30 > 0 && ` · ${p.soldLast30} vendidos en 30 días`}
                        </p>
                      </div>
                      <IconButton label={`Editar ${p.name}`} onClick={() => setEditing(p)}>
                        <Pencil className="size-4" />
                      </IconButton>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="font-semibold text-clay tabular-nums">{formatMoney(p.price)}</p>
                        {isOwner && p.cost != null && p.price > 0 && (
                          <p className="text-xs text-muted">
                            Costo {formatMoney(p.cost)} · margen {Math.round(((p.price - p.cost) / p.price) * 100)}%
                          </p>
                        )}
                      </div>
                      <span className={cx('rounded-full px-3 py-1 text-sm font-semibold tabular-nums', p.low ? 'bg-danger/10 text-danger' : 'bg-blush text-ink')}>{p.stock} und.</span>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="soft" icon={<Truck className="size-4" />} className="flex-1" onClick={() => setRestock(p)}>
                        Llegó mercancía
                      </Button>
                      <Button size="sm" variant="secondary" icon={<History className="size-4" />} onClick={() => setHistory(p)}>
                        Movimientos
                      </Button>
                    </div>
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}
      <ProductSheet key={editing === 'new' ? 'new' : editing?.id ?? 'none'} product={editing} onClose={() => setEditing(null)} />
      <RestockSheet key={restock?.id ?? 'none'} product={restock} onClose={() => setRestock(null)} />
      <HistorySheet product={history} onClose={() => setHistory(null)} />
    </div>
  )
}

function ProductSheet({ product, onClose }: { product: Product | 'new' | null; onClose: () => void }) {
  const p = product && product !== 'new' ? product : null
  const [name, setName] = useState(p?.name ?? '')
  const [brand, setBrand] = useState(p?.brand ?? 'Alma')
  const [category, setCategory] = useState(p?.category ?? '')
  const [sku, setSku] = useState(p?.sku ?? '')
  const [price, setPrice] = useState<number | null>(p?.price ?? null)
  const [cost, setCost] = useState<number | null>(p?.cost ?? null)
  const [stock, setStock] = useState(String(p?.stock ?? ''))
  const [minStock, setMinStock] = useState(String(p?.minStock ?? 3))
  const [description, setDescription] = useState(p?.description ?? '')
  const save = useAction(
    () => {
      const body = { name, brand, category, sku, price: price ?? 0, cost, minStock: Number(minStock) || 0, description, stock: Number(stock) || 0 }
      return p ? api(`admin/products/${p.id}`, { method: 'PATCH', body }) : api('admin/products', { body })
    },
    { invalidate: productKeys, success: p ? 'Producto guardado' : 'Producto creado', onSuccess: onClose },
  )
  const remove = useAction(() => api(`admin/products/${p!.id}`, { method: 'DELETE' }), { invalidate: productKeys, success: 'Producto archivado', onSuccess: onClose })
  return (
    <Sheet
      open={!!product}
      onClose={onClose}
      title={p ? 'Editar producto' : 'Nuevo producto'}
      footer={
        <Button size="lg" block disabled={!name.trim() || price == null} loading={save.isPending} onClick={() => save.mutate(undefined)}>
          Guardar
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nombre" htmlFor="p-name">
          <TextInput id="p-name" value={name} onChange={e => setName(e.target.value)} placeholder="Ej.: Aceite de cutícula" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marca" htmlFor="p-brand">
            <TextInput id="p-brand" value={brand} onChange={e => setBrand(e.target.value)} />
          </Field>
          <Field label="Categoría" htmlFor="p-cat">
            <TextInput id="p-cat" value={category} onChange={e => setCategory(e.target.value)} placeholder="Regalos, Cuidado…" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio de venta" htmlFor="p-price">
            <MoneyInput id="p-price" value={price} onChange={setPrice} />
          </Field>
          <Field label="Costo (opcional)" htmlFor="p-cost" hint="Para ver el margen">
            <MoneyInput id="p-cost" value={cost} onChange={setCost} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label={p ? 'Hay ahora' : 'Cantidad'} htmlFor="p-stock">
            <TextInput id="p-stock" inputMode="numeric" value={stock} onChange={e => setStock(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Avisar con" htmlFor="p-min">
            <TextInput id="p-min" inputMode="numeric" value={minStock} onChange={e => setMinStock(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Código" htmlFor="p-sku">
            <TextInput id="p-sku" value={sku} onChange={e => setSku(e.target.value)} />
          </Field>
        </div>
        <Field label="Descripción (opcional)" htmlFor="p-desc">
          <TextArea id="p-desc" value={description} onChange={e => setDescription(e.target.value)} />
        </Field>
        {p && (
          <Button variant="danger" icon={<Trash2 className="size-4" />} loading={remove.isPending} onClick={() => remove.mutate(undefined)}>
            Archivar producto
          </Button>
        )}
      </div>
    </Sheet>
  )
}

function RestockSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const [qty, setQty] = useState('')
  const [total, setTotal] = useState<number | null>(null)
  const save = useAction(() => api(`admin/products/${product!.id}/purchase`, { body: { qty: Number(qty), total } }), {
    invalidate: productKeys,
    success: 'Stock actualizado',
    onSuccess: onClose,
  })
  return (
    <Sheet
      open={!!product}
      onClose={onClose}
      title="Llegó mercancía"
      footer={
        <Button size="lg" block disabled={!Number(qty)} loading={save.isPending} onClick={() => save.mutate(undefined)}>
          Sumar al inventario
        </Button>
      }
    >
      {product && (
        <div className="flex flex-col gap-4">
          <p className="text-muted">
            {product.name}: hay <strong className="text-ink">{product.stock}</strong> unidades.
          </p>
          <Field label="¿Cuántas llegaron?" htmlFor="r-qty">
            <TextInput id="r-qty" autoFocus inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="¿Cuánto pagaste en total? (opcional)" htmlFor="r-total" hint="Se guarda como gasto en Dinero y actualiza el costo.">
            <MoneyInput id="r-total" value={total} onChange={setTotal} />
          </Field>
        </div>
      )}
    </Sheet>
  )
}

const reasonLabel: Record<ProductMovement['reason'], string> = { purchase: 'Compra', sale: 'Venta', adjust: 'Ajuste', return: 'Devolución', internal: 'Uso interno' }

function HistorySheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['product-movements', product?.id], queryFn: () => api<ProductMovement[]>(`admin/products/${product!.id}/movements`), enabled: !!product })
  return (
    <Sheet open={!!product} onClose={onClose} title={product ? `Movimientos · ${product.name}` : 'Movimientos'}>
      {q.isPending ? (
        <SkeletonList rows={4} />
      ) : !q.data?.length ? (
        <EmptyState title="Sin movimientos" />
      ) : (
        <ul className="flex flex-col divide-y divide-nude/60 rounded-card bg-surface ring-1 ring-nude/60">
          {q.data.map(m => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <strong>{reasonLabel[m.reason]}</strong>
                <span className="block text-muted">
                  {formatShortDate(m.at)}, {formatTime(m.at)}
                  {m.note && ` · ${m.note}`}
                  {m.expenseAmount != null && ` · ${formatMoney(m.expenseAmount)}`}
                </span>
              </span>
              <span className={cx('font-semibold tabular-nums', m.qty > 0 ? 'text-sage' : 'text-ink')}>
                {m.qty > 0 ? '+' : ''}
                {m.qty}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

// ---------------------------------------------------------------- sales history

function SalesPanel() {
  const today = todayLocal()
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day')
  const from = period === 'day' ? today : period === 'week' ? startOfWeek(today) : `${today.slice(0, 8)}01`
  const sales = useSales(from, period === 'week' ? addDays(startOfWeek(today), 6) : today)
  const undo = useAction((id: string) => api(`admin/sales/${id}`, { method: 'DELETE' }), { invalidate: productKeys, success: 'Venta anulada: las unidades volvieron al inventario' })
  const list = sales.data ?? []
  const total = list.reduce((s, x) => s + x.total, 0)
  const byMethod = list.reduce<Record<string, number>>((acc, x) => ((acc[x.method] = (acc[x.method] ?? 0) + x.total), acc), {})
  return (
    <div className="flex flex-col gap-5 lg:max-w-3xl">
      <Segmented
        label="Periodo"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'day', label: 'Hoy' },
          { value: 'week', label: 'Esta semana' },
          { value: 'month', label: 'Este mes' },
        ]}
      />
      {sales.isPending ? (
        <Skeleton className="h-40" />
      ) : sales.isError ? (
        <ErrorBox message="No se pudieron cargar las ventas." onRetry={() => sales.refetch()} />
      ) : (
        <>
          <Card className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted">
                {list.length} {list.length === 1 ? 'venta' : 'ventas'}
              </p>
              <p className="font-display text-4xl font-semibold tabular-nums">{formatMoney(total)}</p>
            </div>
            <ul className="flex flex-wrap gap-2 text-sm">
              {Object.entries(byMethod).map(([m, v]) => (
                <li key={m} className="rounded-full bg-blush px-3 py-1">
                  {methodLabel[m as PaymentMethod].split(' /')[0]}: <strong className="tabular-nums">{formatMoney(v)}</strong>
                </li>
              ))}
            </ul>
          </Card>
          {!list.length ? (
            <EmptyState title="Sin ventas en este periodo">Las ventas de la pestaña “Vender” aparecen aquí.</EmptyState>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map(s => (
                <li key={s.id} className="flex items-start justify-between gap-3 rounded-2xl bg-surface px-4 py-3 ring-1 ring-nude/60">
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold">{s.items.map(i => `${i.qty > 1 ? `${i.qty} × ` : ''}${i.name}`).join(', ')}</p>
                    <p className="text-muted">
                      {formatShortDate(s.soldAt)}, {formatTime(s.soldAt)} · {methodLabel[s.method].split(' /')[0]}
                      {s.staffName && ` · vendió ${s.staffName}`}
                      {s.clientName && ` · ${s.clientName}`}
                      {s.discount > 0 && ` · desc. ${formatMoney(s.discount)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="font-semibold tabular-nums">{formatMoney(s.total)}</span>
                    <IconButton label="Anular venta" disabled={undo.isPending} onClick={() => confirm('¿Anular esta venta? Las unidades vuelven al inventario.') && undo.mutate(s.id)}>
                      {undo.isPending && undo.variables === s.id ? <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <Trash2 className="size-4 text-danger" />}
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
