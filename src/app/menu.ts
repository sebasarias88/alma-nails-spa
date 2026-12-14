import { BarChart3, Bell, CalendarClock, CalendarCog, Clock, CreditCard, FlaskConical, Gift, HandCoins, HardDrive, Images, KeyRound, MessageSquareText, Package, PiggyBank, Smartphone, Sparkles, Store, UsersRound } from 'lucide-react'
import type { Role } from '@shared/types'

const ALL: Role[] = ['owner', 'reception', 'artist']
const MANAGERS: Role[] = ['owner', 'reception']
const OWNER: Role[] = ['owner']

/** Everything under "Más". On the phone it's a list; on desktop it lives in the sidebar, grouped. `roles` = who sees it. */
export const moreItems = [
  { to: '/app/mas/equipo', icon: UsersRound, label: 'Equipo', hint: 'Manicuristas, sus servicios, días y accesos', roles: OWNER },
  { to: '/app/mas/nomina', icon: HandCoins, label: 'Nómina y comisiones', hint: 'Lo que gana cada una, vales y quincenas', roles: OWNER },
  { to: '/app/inventario', icon: Package, label: 'Inventario y caja', hint: 'Venta de productos, stock e insumos', roles: MANAGERS },
  { to: '/app/mas/notificaciones', icon: Bell, label: 'Notificaciones', hint: 'Que te suene el celular con cada reserva', roles: ALL },
  { to: '/app/mas/demo', icon: FlaskConical, label: 'Probar el sistema', hint: 'Simula una reserva y mira llegar el aviso', roles: MANAGERS, demoOnly: true },
  { to: '/app/mas/espera', icon: CalendarClock, label: 'Lista de espera', hint: 'Quién quiere un día que está lleno', roles: MANAGERS },
  { to: '/app/mas/visitas', icon: BarChart3, label: 'Visitas a la página', hint: 'Cuántas personas entran, de dónde y qué miran', roles: OWNER },
  { to: '/app/mas/servicios', icon: Sparkles, label: 'Servicios y precios', hint: 'Lo que ofrece Alma, precios y duración', roles: OWNER },
  { to: '/app/mas/galeria', icon: Images, label: 'Fotos y galería', hint: 'Los trabajos en la página de reservas', roles: OWNER },
  { to: '/app/mas/horario', icon: Clock, label: 'Horario y festivos', hint: 'Días y horas en que abre el spa', roles: OWNER },
  { to: '/app/mas/reservas', icon: CalendarCog, label: 'Reglas de reserva', hint: 'Anticipación, margen entre citas, políticas', roles: OWNER },
  { to: '/app/mas/cuentas', icon: CreditCard, label: 'Cuentas de pago', hint: 'Nequi, Daviplata, Bancolombia, llave y QR', roles: OWNER },
  { to: '/app/mas/abonos', icon: PiggyBank, label: 'Abonos', hint: 'Cuándo pedir abono y los datos de pago', roles: OWNER },
  { to: '/app/mas/mensajes', icon: MessageSquareText, label: 'Mensajes de WhatsApp', hint: 'Edita los textos que se envían', roles: OWNER },
  { to: '/app/mas/fidelidad', icon: Gift, label: 'Fidelidad y metas', hint: 'Premio por visitas y meta del mes', roles: OWNER },
  { to: '/app/mas/negocio', icon: Store, label: 'El negocio', hint: 'Nombre, WhatsApp, dirección, Instagram', roles: OWNER },
  { to: '/app/mas/almacenamiento', icon: HardDrive, label: 'Almacenamiento', hint: 'Espacio usado y liberar espacio', roles: OWNER },
  { to: '/app/mas/instalar', icon: Smartphone, label: 'Instalar en el celular', hint: 'Tenerla como app en el iPhone o Android', roles: ALL },
  { to: '/app/mas/cuenta', icon: KeyRound, label: 'Mi cuenta', hint: 'Contraseña, cerrar sesión, copia de seguridad', roles: ALL },
] as const

export type MoreItem = (typeof moreItems)[number]

export const itemsFor = (role: Role, demo: boolean) => moreItems.filter(i => (i.roles as readonly Role[]).includes(role) && (!('demoOnly' in i) || demo))

const groups: { label: string; paths: MoreItem['to'][] }[] = [
  { label: 'Equipo y negocio', paths: ['/app/mas/equipo', '/app/mas/nomina', '/app/inventario', '/app/mas/servicios', '/app/mas/galeria', '/app/mas/espera'] },
  { label: 'Página y clientas', paths: ['/app/mas/visitas', '/app/mas/notificaciones', '/app/mas/demo', '/app/mas/mensajes', '/app/mas/fidelidad', '/app/mas/cuentas', '/app/mas/abonos'] },
  { label: 'Ajustes', paths: ['/app/mas/horario', '/app/mas/reservas', '/app/mas/negocio', '/app/mas/almacenamiento', '/app/mas/instalar', '/app/mas/cuenta'] },
]

export function sidebarGroupsFor(role: Role, demo: boolean) {
  const mine = itemsFor(role, demo)
  return groups.map(g => ({ label: g.label, items: mine.filter(i => g.paths.includes(i.to)) })).filter(g => g.items.length)
}
