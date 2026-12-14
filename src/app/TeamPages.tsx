import { CalendarRange, Check, HandCoins, KeyRound, Pencil, Plus, Trash2, UserPlus, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { capitalize, dayToIso, formatMoney, formatShortDate } from '@shared/format'
import { addMonths, monthDays, todayLocal } from '@shared/time'
import type { PaymentMethod, PayMode, PayoutKind, PayrollRow, Role, Staff, StaffPayout } from '@shared/types'
import { api } from '@/lib/api'
import { useAction, useBootstrap, useEarnings, usePayroll, useStaff } from '@/lib/queries'
import { Amount, Button, Card, cx, EmptyState, ErrorBox, Field, IconButton, MoneyInput, Picker, SectionTitle, Segmented, Sheet, Skeleton, SkeletonList, TextArea, TextInput, Toggle } from '@/components/ui'
import { SubPage } from './More'
import { StaffAvatar } from './pickers'
import { methodOptions } from './status'

const roleLabel: Record<Role, string> = { owner: 'Administración', reception: 'Recepción', artist: 'Manicurista' }
const payLabel: Record<PayMode, string> = { commission: 'Comisión', salary: 'Salario fijo', mixed: 'Básico + comisión' }
const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const COLORS = ['#8e3b2e', '#c4834a', '#6f8f78', '#4a3128', '#b0657a', '#5b6f8f', '#cdb497', '#9a7b4f']
const teamKeys = [['bootstrap'], ['staff'], ['payroll'], ['today'], ['calendar']]

const payText = (s: Pick<Staff, 'payMode' | 'commissionPct' | 'baseSalary' | 'productCommissionPct'>) =>
  s.payMode === 'commission'
    ? `${s.commissionPct}% de sus servicios`
    : s.payMode === 'salary'
      ? `${formatMoney(s.baseSalary)} al mes`
      : `${formatMoney(s.baseSalary)} + ${s.commissionPct}%`

// ---------------------------------------------------------------- Equipo

export function TeamPage() {
  const staff = useStaff()
  const [editing, setEditing] = useState<Staff | 'new' | null>(null)
  const list = (staff.data ?? []).filter(s => s.role !== 'owner')
  return (
    <SubPage wide title="Equipo" intro="Quién trabaja en Alma, qué servicios hace cada una, sus días, cómo se le paga y su acceso a la app.">
      <div>
        <Button icon={<UserPlus className="size-4" />} onClick={() => setEditing('new')}>
          Agregar persona
        </Button>
      </div>
      {staff.isPending ? (
        <SkeletonList rows={3} />
      ) : staff.isError ? (
        <ErrorBox message="No se pudo cargar el equipo." onRetry={() => staff.refetch()} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map(s => (
            <li key={s.id} className={cx('flex flex-col gap-4 rounded-card bg-surface p-5 ring-1 ring-nude/60', !s.active && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <StaffAvatar staff={s} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-2xl leading-tight font-semibold">{s.name}</p>
                  <p className="text-sm text-muted">{s.title ?? roleLabel[s.role]}</p>
                </div>
                <IconButton label={`Editar a ${s.name}`} onClick={() => setEditing(s)}>
                  <Pencil className="size-4" />
                </IconButton>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted">Rol</dt>
                  <dd className="font-semibold">{roleLabel[s.role]}</dd>
                </div>
                <div>
                  <dt className="text-muted">Pago</dt>
                  <dd className="font-semibold">{payText(s)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted">Días</dt>
                  <dd className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5, 6, 0].map(d => (
                      <span key={d} className={cx('grid h-7 w-9 place-items-center rounded-full text-xs font-semibold', s.workDays.includes(d) ? 'text-white' : 'bg-blush text-muted/70')} style={s.workDays.includes(d) ? { background: s.color } : undefined}>
                        {WEEKDAYS[d]}
                      </span>
                    ))}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted">Acceso a la app</dt>
                  <dd className="font-semibold">{s.loginEmail ?? <span className="font-normal text-muted">Sin acceso todavía</span>}</dd>
                </div>
              </dl>
              {!s.takesBookings && <p className="rounded-xl bg-blush px-3 py-2 text-xs">No recibe citas (no aparece en la agenda ni en la página de reservas).</p>}
            </li>
          ))}
        </ul>
      )}
      <StaffSheet key={editing === 'new' ? 'new' : editing?.id ?? 'none'} staff={editing} onClose={() => setEditing(null)} />
    </SubPage>
  )
}

function StaffSheet({ staff, onClose }: { staff: Staff | 'new' | null; onClose: () => void }) {
  const boot = useBootstrap()
  const s = staff && staff !== 'new' ? staff : null
  const [name, setName] = useState(s?.name ?? '')
  const [title, setTitle] = useState(s?.title ?? 'Manicurista')
  const [role, setRole] = useState<Role>(s?.role ?? 'artist')
  const [color, setColor] = useState(s?.color ?? COLORS[4])
  const [phone, setPhone] = useState(s?.phone ?? '')
  const [bio, setBio] = useState(s?.bio ?? '')
  const [takesBookings, setTakesBookings] = useState(s?.takesBookings ?? true)
  const [workDays, setWorkDays] = useState<number[]>(s?.workDays ?? [1, 2, 3, 4, 5, 6])
  const [serviceIds, setServiceIds] = useState<string[]>(s?.serviceIds ?? [])
  const [payMode, setPayMode] = useState<PayMode>(s?.payMode ?? 'commission')
  const [commission, setCommission] = useState(String(s?.commissionPct ?? 40))
  const [productCommission, setProductCommission] = useState(String(s?.productCommissionPct ?? 10))
  const [salary, setSalary] = useState<number | null>(s?.baseSalary ?? null)
  const [email, setEmail] = useState(s?.loginEmail ?? '')
  const [password, setPassword] = useState('')
  const services = (boot.data?.services ?? []).filter(x => x.active && x.kind === 'service')

  const save = useAction(
    async () => {
      const body = {
        name,
        title,
        role,
        color,
        phone,
        bio,
        takesBookings: role === 'artist' ? takesBookings : false,
        workDays,
        serviceIds,
        payMode,
        commissionPct: Number(commission) || 0,
        productCommissionPct: Number(productCommission) || 0,
        baseSalary: salary ?? 0,
      }
      const id = s ? (await api(`admin/staff/${s.id}`, { method: 'PATCH', body }), s.id) : (await api<{ id: string }>('admin/staff', { body })).id
      if (email.trim() && (email !== s?.loginEmail || password)) await api(`admin/staff/${id}/account`, { method: 'PUT', body: { email, password: password || null } })
    },
    { invalidate: teamKeys, success: s ? 'Cambios guardados' : 'Persona agregada al equipo', onSuccess: onClose },
  )
  const deactivate = useAction(() => api(`admin/staff/${s!.id}`, { method: 'PATCH', body: { active: !s!.active } }), { invalidate: teamKeys, success: s?.active ? 'Desactivada: ya no recibe citas ni entra a la app' : 'Activada de nuevo', onSuccess: onClose })
  const revoke = useAction(() => api(`admin/staff/${s!.id}/account`, { method: 'DELETE' }), { invalidate: teamKeys, success: 'Acceso quitado', onSuccess: onClose })
  const toggleDay = (d: number) => setWorkDays(w => (w.includes(d) ? w.filter(x => x !== d) : [...w, d].sort()))
  const toggleService = (id: string) => setServiceIds(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]))
  const needsPassword = !!email.trim() && !s?.loginEmail && password.length < 8

  return (
    <Sheet
      open={!!staff}
      onClose={onClose}
      wide
      title={s ? `Editar a ${s.name}` : 'Agregar al equipo'}
      footer={
        <Button size="lg" block disabled={!name.trim() || needsPassword} loading={save.isPending} onClick={() => save.mutate(undefined)}>
          Guardar
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nombre" htmlFor="st-name">
              <TextInput id="st-name" value={name} onChange={e => setName(e.target.value)} />
            </Field>
            <Field label="Rol" htmlFor="st-role">
              <Picker
                id="st-role"
                label="Rol"
                value={role}
                onChange={setRole}
                options={[
                  { value: 'artist', label: 'Manicurista', hint: 'Ve solo su agenda y sus ganancias' },
                  { value: 'reception', label: 'Recepción', hint: 'Agenda, clientas, caja e inventario' },
                  { value: 'owner', label: 'Administración', hint: 'Ve todo, incluido el dinero' },
                ]}
              />
            </Field>
          </div>
          <Field label="Cargo o especialidad" htmlFor="st-title">
            <TextInput id="st-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej.: Manicurista · soft gel" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Celular" htmlFor="st-phone">
              <TextInput id="st-phone" type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} />
            </Field>
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-semibold">Color en la agenda</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Color">
                {COLORS.map(c => (
                  <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cx('grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-cream', color === c && 'ring-2 ring-ink')} style={{ background: c }}>
                    {color === c && <Check className="size-4 text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {role === 'artist' && (
            <Field label="Sobre ella (sale en la página de reservas)" htmlFor="st-bio">
              <TextArea id="st-bio" value={bio} onChange={e => setBio(e.target.value)} placeholder="Ej.: Amante del efecto carey y los diseños delicados." />
            </Field>
          )}
        </section>

        {role === 'artist' && (
          <section className="flex flex-col gap-3">
            <h3 className="font-semibold">Agenda</h3>
            <Toggle checked={takesBookings} onChange={setTakesBookings} label="Recibe citas" description="Aparece en la agenda y las clientas la pueden elegir al reservar." />
            <div>
              <p className="mb-2 text-sm font-semibold">Días que trabaja</p>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map(d => (
                  <button key={d} type="button" aria-pressed={workDays.includes(d)} onClick={() => toggleDay(d)} className={cx('h-10 w-12 rounded-full text-sm font-semibold ring-1', workDays.includes(d) ? 'bg-ink text-white ring-ink' : 'bg-surface ring-nude')}>
                    {WEEKDAYS[d]}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">Trabaja en el horario del spa esos días. Para un día libre puntual usa “Bloquear tiempo” en la agenda.</p>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Servicios que hace</p>
              <button type="button" aria-pressed={!serviceIds.length} onClick={() => setServiceIds([])} className={cx('mb-2 h-9 rounded-full px-4 text-sm font-semibold ring-1', !serviceIds.length ? 'bg-clay text-white ring-clay' : 'bg-surface ring-nude')}>
                Todos los servicios
              </button>
              <div className="flex flex-wrap gap-1.5">
                {services.map(x => (
                  <button key={x.id} type="button" aria-pressed={serviceIds.includes(x.id)} onClick={() => toggleService(x.id)} className={cx('h-9 rounded-full px-3 text-sm ring-1', serviceIds.includes(x.id) ? 'bg-blush font-semibold text-clay ring-clay' : 'bg-surface ring-nude')}>
                    {x.name}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Cómo se le paga</h3>
          <Segmented
            label="Forma de pago"
            value={payMode}
            onChange={setPayMode}
            options={[
              { value: 'commission', label: 'Comisión' },
              { value: 'mixed', label: 'Básico + %' },
              { value: 'salary', label: 'Salario' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            {payMode !== 'salary' && (
              <Field label="% de sus servicios" htmlFor="st-com" hint="Sobre lo que paga la clienta (sin propina)">
                <TextInput id="st-com" inputMode="numeric" value={commission} onChange={e => setCommission(e.target.value.replace(/\D/g, '').slice(0, 3))} />
              </Field>
            )}
            {payMode !== 'commission' && (
              <Field label="Salario o básico mensual" htmlFor="st-sal">
                <MoneyInput id="st-sal" value={salary} onChange={setSalary} />
              </Field>
            )}
            <Field label="% por venta de productos" htmlFor="st-pcom">
              <TextInput id="st-pcom" inputMode="numeric" value={productCommission} onChange={e => setProductCommission(e.target.value.replace(/\D/g, '').slice(0, 3))} />
            </Field>
          </div>
          <p className="text-xs text-muted">Las propinas son 100% de quien hizo el servicio. La nómina se calcula sola con las citas cobradas.</p>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-4" /> Acceso a la app
          </h3>
          <Field label="Correo para entrar" htmlFor="st-email">
            <TextInput id="st-email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nombre@correo.com" />
          </Field>
          <Field label={s?.loginEmail ? 'Nueva contraseña (opcional)' : 'Contraseña'} htmlFor="st-pass" hint="Mínimo 8 caracteres. Díselo en persona; al cambiarla se cierran sus sesiones abiertas.">
            <TextInput id="st-pass" type="text" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
          </Field>
          {s?.loginEmail && (
            <Button variant="danger" size="sm" className="self-start" loading={revoke.isPending} onClick={() => revoke.mutate(undefined)}>
              Quitar acceso a la app
            </Button>
          )}
        </section>

        {s && (
          <Button variant="secondary" loading={deactivate.isPending} onClick={() => deactivate.mutate(undefined)}>
            {s.active ? 'Desactivar (ya no trabaja aquí)' : 'Activar de nuevo'}
          </Button>
        )}
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------- periods (fortnights, as the team is paid)

type PeriodKey = 'fortnight' | 'prevFortnight' | 'month' | 'prevMonth'

function periodRange(key: PeriodKey): { from: string; to: string; label: string } {
  const today = todayLocal()
  const month = today.slice(0, 7)
  const days = monthDays(month)
  const firstHalf = Number(today.slice(8)) <= 15
  const prev = addMonths(month, -1)
  const prevDays = monthDays(prev)
  const fmt = (d: string) => formatShortDate(dayToIso(d)).split(' ').slice(1).join(' ')
  const make = (from: string, to: string, label: string) => ({ from, to, label: `${label} · ${fmt(from)} – ${fmt(to)}` })
  if (key === 'fortnight') return firstHalf ? make(days[0], days[14], 'Quincena actual') : make(days[15], days[days.length - 1], 'Quincena actual')
  if (key === 'prevFortnight') return firstHalf ? make(prevDays[15], prevDays[prevDays.length - 1], 'Quincena anterior') : make(days[0], days[14], 'Quincena anterior')
  if (key === 'month') return make(days[0], days[days.length - 1], capitalize(new Intl.DateTimeFormat('es-CO', { month: 'long', timeZone: 'America/Bogota' }).format(new Date(dayToIso(`${month}-15`)))))
  return make(prevDays[0], prevDays[prevDays.length - 1], capitalize(new Intl.DateTimeFormat('es-CO', { month: 'long', timeZone: 'America/Bogota' }).format(new Date(dayToIso(`${prev}-15`)))))
}

function PeriodPicker({ value, onChange }: { value: PeriodKey; onChange: (v: PeriodKey) => void }) {
  return (
    <Picker<PeriodKey>
      label="Periodo"
      value={value}
      onChange={onChange}
      searchable={false}
      options={(['fortnight', 'prevFortnight', 'month', 'prevMonth'] as PeriodKey[]).map(k => ({ value: k, label: periodRange(k).label }))}
    />
  )
}

const payoutLabel: Record<PayoutKind, string> = { advance: 'Vale / adelanto', bonus: 'Bono', deduction: 'Descuento', settlement: 'Pago de quincena' }

// ---------------------------------------------------------------- Nómina (owner)

export function PayrollPage() {
  const [period, setPeriod] = useState<PeriodKey>('fortnight')
  const range = periodRange(period)
  const q = usePayroll(range.from, range.to)
  const [payout, setPayout] = useState<{ row: PayrollRow; kind: PayoutKind } | null>(null)
  const remove = useAction((id: string) => api(`admin/payroll/payouts/${id}`, { method: 'DELETE' }), { invalidate: [['payroll'], ['money']], success: 'Movimiento borrado' })

  return (
    <SubPage wide title="Nómina y comisiones" intro="Se calcula sola con las citas cobradas: comisión de cada una, propinas, ventas de productos, básico, vales y lo que falta por pagar.">
      <div className="max-w-sm">
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      {q.isPending ? (
        <SkeletonList rows={3} />
      ) : q.isError ? (
        <ErrorBox message="No se pudo calcular la nómina." onRetry={() => q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:max-w-4xl lg:grid-cols-3">
            <Card>
              <p className="text-sm text-muted">Entró al spa</p>
              <Amount value={formatMoney(q.data.totals.revenue)} className="mt-1 leading-8 font-semibold" />
              <p className="text-xs text-muted">Servicios + productos</p>
            </Card>
            <Card>
              <p className="text-sm text-muted">Ganó el equipo</p>
              <Amount value={formatMoney(q.data.totals.teamCost)} className="mt-1 leading-8 font-semibold" />
              <p className="text-xs text-muted">{q.data.totals.revenue ? `${Math.round((q.data.totals.teamCost / q.data.totals.revenue) * 100)}% de lo que entró` : ' '}</p>
            </Card>
            <Card className="col-span-2 !bg-cocoa text-white !ring-0 lg:col-span-1">
              <p className="text-sm text-white/75">Falta por pagar</p>
              <Amount value={formatMoney(q.data.totals.due)} max={1.875} className="mt-1 font-display leading-9 font-semibold" />
            </Card>
          </div>

          <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {q.data.rows.map(r => (
              <li key={r.staffId} className="min-w-0">
                <PayrollCard row={r} onPayout={kind => setPayout({ row: r, kind })} />
              </li>
            ))}
          </ul>

          <section className="lg:max-w-3xl">
            <SectionTitle>Pagos, vales y bonos del periodo</SectionTitle>
            {!q.data.payouts.length ? (
              <EmptyState title="Sin movimientos">Cuando registres un vale o pagues la quincena, aparece aquí.</EmptyState>
            ) : (
              <PayoutList payouts={q.data.payouts} onRemove={id => remove.mutate(id)} removing={remove.isPending ? (remove.variables as string) : null} />
            )}
          </section>
        </>
      )}
      <PayoutSheet key={payout ? `${payout.row.staffId}-${payout.kind}` : 'none'} target={payout} period={range} onClose={() => setPayout(null)} />
    </SubPage>
  )
}

function Line({ label, value, strong, minus, hint }: { label: string; value: number; strong?: boolean; minus?: boolean; hint?: string }) {
  if (!value && !strong) return null
  return (
    <div className={cx('flex items-baseline justify-between gap-3 py-1', strong && 'font-semibold')}>
      <span className={cx('min-w-0', !strong && 'text-ink/80')}>
        {label}
        {hint && <span className="ml-1 text-xs text-muted">{hint}</span>}
      </span>
      <span className={cx('shrink-0 tabular-nums', minus && 'text-danger')}>
        {minus ? '− ' : ''}
        {formatMoney(value)}
      </span>
    </div>
  )
}

function PayrollCard({ row: r, onPayout }: { row: PayrollRow; onPayout?: (kind: PayoutKind) => void }) {
  return (
    <Card className="flex h-full flex-col gap-3 !p-5">
      <div className="flex items-center gap-3">
        <StaffAvatar staff={{ name: r.name, color: r.color, photoKey: null }} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-2xl leading-tight font-semibold">{r.name}</p>
          <p className="text-sm text-muted">
            {roleLabel[r.role]} · {payLabel[r.payMode]}
            {r.appointments > 0 && ` · ${r.appointments} citas`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-muted">Por pagar</p>
          <p className={cx('font-display text-2xl font-semibold tabular-nums', r.due <= 0 && 'text-sage')}>{r.due <= 0 ? 'Al día' : formatMoney(r.due)}</p>
        </div>
      </div>
      <div className="rounded-2xl bg-cream px-4 py-2 text-sm">
        {r.serviceRevenue > 0 && <Line label="Sus servicios cobrados" value={r.serviceRevenue} hint="(base)" />}
        <Line label={`Comisión ${r.commissionPct}%`} value={r.serviceCommission} />
        <Line label="Propinas" value={r.tips} />
        <Line label={`Productos vendidos ${formatMoney(r.productSales)} × ${r.productCommissionPct}%`} value={r.productCommission} />
        <Line label="Básico / salario del periodo" value={r.salary} />
        <Line label="Bonos" value={r.bonuses} />
        <Line label="Descuentos" value={r.deductions} minus />
        <div className="my-1 border-t border-nude/70" />
        <Line label="Ganado en el periodo" value={r.earned} strong />
        <Line label="Vales ya entregados" value={r.advances} minus />
        <Line label="Ya pagado" value={r.settled} minus />
      </div>
      {r.topServices.length > 0 && <p className="text-xs text-muted">Más hizo: {r.topServices.map(t => `${t.name} (${t.count})`).join(', ')}</p>}
      {onPayout && (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button size="sm" icon={<Wallet className="size-4" />} disabled={r.due <= 0} onClick={() => onPayout('settlement')}>
            Pagar {r.due > 0 ? formatMoney(r.due) : ''}
          </Button>
          <Button size="sm" variant="soft" icon={<HandCoins className="size-4" />} onClick={() => onPayout('advance')}>
            Registrar vale
          </Button>
          <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => onPayout('bonus')}>
            Bono
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onPayout('deduction')}>
            Descuento
          </Button>
        </div>
      )}
    </Card>
  )
}

function PayoutList({ payouts, onRemove, removing }: { payouts: StaffPayout[]; onRemove?: (id: string) => void; removing?: string | null }) {
  return (
    <ul className="flex flex-col divide-y divide-nude/60 rounded-card bg-surface ring-1 ring-nude/60">
      {payouts.map(p => (
        <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
          <span className="min-w-0">
            <strong>{p.staffName}</strong> · {payoutLabel[p.kind]}
            <span className="block text-muted">
              {formatShortDate(p.paidAt)}
              {p.periodFrom && p.periodTo && ` · periodo ${formatShortDate(dayToIso(p.periodFrom))} – ${formatShortDate(dayToIso(p.periodTo))}`}
              {p.note && ` · ${p.note}`}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <span className={cx('font-semibold tabular-nums', p.kind === 'deduction' && 'text-danger')}>{formatMoney(p.amount)}</span>
            {onRemove && (
              <IconButton label="Borrar" disabled={!!removing} onClick={() => onRemove(p.id)}>
                {removing === p.id ? <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <Trash2 className="size-4 text-danger" />}
              </IconButton>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

function PayoutSheet({ target, period, onClose }: { target: { row: PayrollRow; kind: PayoutKind } | null; period: { from: string; to: string }; onClose: () => void }) {
  const [amount, setAmount] = useState<number | null>(target?.kind === 'settlement' ? target.row.due : null)
  const [method, setMethod] = useState<PaymentMethod>(target?.kind === 'settlement' ? 'transfer' : 'cash')
  const [note, setNote] = useState('')
  const save = useAction(
    () =>
      api('admin/payroll/payouts', {
        body: { staffId: target!.row.staffId, kind: target!.kind, amount, method, note, periodFrom: target!.kind === 'settlement' ? period.from : null, periodTo: target!.kind === 'settlement' ? period.to : null },
      }),
    { invalidate: [['payroll'], ['money'], ['earnings']], success: target?.kind === 'settlement' ? 'Pago registrado' : 'Guardado', onSuccess: onClose },
  )
  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      title={target ? `${payoutLabel[target.kind]} · ${target.row.name}` : ''}
      footer={
        <Button size="lg" block disabled={!amount} loading={save.isPending} onClick={() => save.mutate(undefined)}>
          Guardar
        </Button>
      }
    >
      {target && (
        <div className="flex flex-col gap-4">
          {target.kind === 'settlement' && <p className="rounded-2xl bg-blush px-4 py-3 text-sm">Pago del periodo. Lo calculado es {formatMoney(target.row.due)}; puedes ajustarlo si le pagaste otro valor.</p>}
          {target.kind === 'advance' && <p className="rounded-2xl bg-blush px-4 py-3 text-sm">El vale se descuenta solo de lo que se le paga en la quincena.</p>}
          <Field label="Valor" htmlFor="po-amount">
            <MoneyInput id="po-amount" autoFocus value={amount} onChange={setAmount} />
          </Field>
          <Field label="¿Cómo se le pagó?" htmlFor="po-method">
            <Picker id="po-method" label="Medio de pago" value={method} onChange={setMethod} options={methodOptions} searchable={false} />
          </Field>
          <Field label="Nota (opcional)" htmlFor="po-note">
            <TextInput id="po-note" value={note} onChange={e => setNote(e.target.value)} placeholder={target.kind === 'bonus' ? 'Ej.: meta de ventas' : ''} />
          </Field>
        </div>
      )}
    </Sheet>
  )
}

// ---------------------------------------------------------------- Mis ganancias (artist)

export function EarningsPage() {
  const [period, setPeriod] = useState<PeriodKey>('fortnight')
  const range = useMemo(() => periodRange(period), [period])
  const q = useEarnings(range.from, range.to)
  return (
    <div className="flex flex-col gap-5 lg:max-w-3xl">
      <div>
        <h1 className="font-display text-4xl leading-tight font-semibold">Mis ganancias</h1>
        <p className="mt-1 text-muted">Lo que llevas ganado con tus citas, propinas y ventas. Se actualiza cada vez que se cobra una cita tuya.</p>
      </div>
      <div className="max-w-sm">
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      {q.isPending ? (
        <Skeleton className="h-72" />
      ) : q.isError ? (
        <ErrorBox message="No se pudieron cargar tus ganancias." onRetry={() => q.refetch()} />
      ) : !q.data?.row ? (
        <EmptyState title="Sin datos">Tu usuario no está unido a una persona del equipo. Pídeselo a la administración.</EmptyState>
      ) : (
        <>
          <Card className="flex flex-col gap-1 !bg-cocoa !p-6 text-white !ring-0">
            <p className="flex items-center gap-2 text-sm text-white/75">
              <CalendarRange className="size-4" /> {range.label}
            </p>
            <p className="font-display text-5xl font-semibold tabular-nums">{formatMoney(q.data.row.earned)}</p>
            <p className="text-white/80">
              ganado en {q.data.row.appointments} {q.data.row.appointments === 1 ? 'cita' : 'citas'}
              {q.data.row.due > 0 && ` · te falta por recibir ${formatMoney(q.data.row.due)}`}
            </p>
          </Card>
          <PayrollCard row={q.data.row} />
          {q.data.payouts.length > 0 && (
            <section>
              <SectionTitle>Lo que ya recibiste</SectionTitle>
              <PayoutList payouts={q.data.payouts} />
            </section>
          )}
        </>
      )}
    </div>
  )
}

