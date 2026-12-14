import type { Role } from '../shared/types'

/*
 * What each role may call under /api/admin/*. The owner can do everything.
 * This is checked on the server for every request: hiding a button in the app is not enough,
 * because anyone can type a URL or call the API by hand.
 *
 *  reception: runs the front desk — agenda, clients, check-in/out, product sales, inventory.
 *             No business totals, payroll, team pay or settings.
 *  artist:    sees and works on her own appointments, her earnings, and supplies she uses.
 */

type Rule = [method: string, pattern: RegExp]

const any = (p: string): Rule => ['*', new RegExp(`^${p}$`)]
const get = (p: string): Rule => ['GET', new RegExp(`^${p}$`)]
const post = (p: string): Rule => ['POST', new RegExp(`^${p}$`)]
const patch = (p: string): Rule => ['PATCH', new RegExp(`^${p}$`)]
const del = (p: string): Rule => ['DELETE', new RegExp(`^${p}$`)]

const ID = '[\\w-]+'

const shared: Rule[] = [
  get('bootstrap'),
  get('today'),
  get('calendar'),
  get('appointments/upcoming'),
  get(`appointments/${ID}`),
  get(`appointments/${ID}/photos`),
  post(`appointments/${ID}/photos`),
  del(`appointment-photos/${ID}`),
  get('clients'),
  get(`clients/${ID}`),
  post('messages'),
  get('supplies'),
  post(`supplies/${ID}/use`),
  get('products'),
  any('push/.*'),
  any('notifications(/.*)?'),
  any('me/.*'),
  post('account/password'),
]

const rules: Record<Exclude<Role, 'owner'>, Rule[]> = {
  reception: [
    ...shared,
    get('slots'),
    post('appointments'),
    patch(`appointments/${ID}`),
    post(`appointments/${ID}/(status|deposit|checkout)`),
    post('clients'),
    patch(`clients/${ID}`),
    post('time-off'),
    del(`time-off/${ID}`),
    get('gallery'),
    post(`appointment-photos/${ID}/to-gallery`),
    any('supplies(/.*)?'),
    any('products(/.*)?'),
    any('sales(/.*)?'),
    any('waitlist(/.*)?'),
    get('staff'),
    any('demo/.*'),
  ],
  artist: [...shared, patch(`appointments/${ID}`), post(`appointments/${ID}/status`)],
}

export function allowed(role: Role, method: string, path: string): boolean {
  if (role === 'owner') return true
  return rules[role].some(([m, re]) => (m === '*' || m === method) && re.test(path))
}
