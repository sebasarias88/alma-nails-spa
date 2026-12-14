import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useState } from 'react'
import type { AppNotification, AppointmentSummary, Bootstrap, ClientDetail, ClientListItem, MoneySummary, PayrollRow, PayrollSummary, Product, ProductSale, Settings, Staff, TimeOff, TodayData, User } from '@shared/types'
import { api } from './api'
import { useToast } from '@/components/toast'
import { errorMessage } from './api'

export const keys = {
  auth: ['auth'] as const,
  bootstrap: ['bootstrap'] as const,
  today: ['today'] as const,
  calendar: (from: string, to: string) => ['calendar', from, to] as const,
  appointment: (id: string) => ['appointment', id] as const,
  clients: (q: string) => ['clients', q] as const,
  client: (id: string) => ['client', id] as const,
  money: (from: string, to: string) => ['money', from, to] as const,
  staff: ['staff'] as const,
  payroll: (from: string, to: string) => ['payroll', from, to] as const,
  earnings: (from: string, to: string) => ['earnings', from, to] as const,
  products: ['products'] as const,
  sales: (from: string, to: string) => ['sales', from, to] as const,
  notifications: ['notifications'] as const,
}

export const useAuth = () => useQuery({ queryKey: keys.auth, queryFn: () => api<{ user: User | null; setupNeeded: boolean; demo: boolean }>('auth/status'), staleTime: Infinity })

/** The signed-in person and what her role lets her do (the server checks it again on every call). */
export function useRole() {
  const { data } = useBootstrap()
  const role = data?.user.role ?? 'artist'
  return {
    user: data?.user ?? null,
    role,
    isOwner: role === 'owner',
    isManager: role === 'owner' || role === 'reception',
    isArtist: role === 'artist',
  }
}

/** Artists who take appointments (for pickers and the agenda columns). */
export const useArtists = (): Staff[] => {
  const { data } = useBootstrap()
  return (data?.staff ?? []).filter(s => s.active && s.takesBookings)
}

export const useBootstrap = () => useQuery({ queryKey: keys.bootstrap, queryFn: () => api<Bootstrap>('admin/bootstrap') })

export const useToday = () => useQuery({ queryKey: keys.today, queryFn: () => api<TodayData>('admin/today'), refetchInterval: 60_000 })

export const useCalendar = (from: string, to: string) =>
  useQuery({ queryKey: keys.calendar(from, to), queryFn: () => api<{ appointments: AppointmentSummary[]; timeOff: TimeOff[] }>(`admin/calendar?from=${from}&to=${to}`), refetchInterval: 60_000 })

export const useClients = (q: string) => useQuery({ queryKey: keys.clients(q), queryFn: () => api<ClientListItem[]>(`admin/clients?q=${encodeURIComponent(q)}`), placeholderData: prev => prev })

export const useClient = (id: string) => useQuery({ queryKey: keys.client(id), queryFn: () => api<ClientDetail>(`admin/clients/${id}`) })

export const useMoney = (from: string, to: string) => useQuery({ queryKey: keys.money(from, to), queryFn: () => api<MoneySummary>(`admin/money?from=${from}&to=${to}`), placeholderData: prev => prev })

export const useStaff = () => useQuery({ queryKey: keys.staff, queryFn: () => api<Staff[]>('admin/staff') })

export const usePayroll = (from: string, to: string) => useQuery({ queryKey: keys.payroll(from, to), queryFn: () => api<PayrollSummary>(`admin/payroll?from=${from}&to=${to}`), placeholderData: prev => prev })

export const useEarnings = (from: string, to: string) =>
  useQuery({ queryKey: keys.earnings(from, to), queryFn: () => api<(PayrollSummary & { row: PayrollRow | null }) | null>(`admin/me/earnings?from=${from}&to=${to}`), placeholderData: prev => prev })

export const useProducts = () => useQuery({ queryKey: keys.products, queryFn: () => api<Product[]>('admin/products') })

export const useSales = (from: string, to: string) => useQuery({ queryKey: keys.sales(from, to), queryFn: () => api<ProductSale[]>(`admin/sales?from=${from}&to=${to}`), placeholderData: prev => prev })

/** Bell: polled every 20 s so a new booking shows up even without push permission. */
export const useNotifications = () =>
  useQuery({ queryKey: keys.notifications, queryFn: () => api<{ items: AppNotification[]; unread: number }>('admin/notifications'), refetchInterval: 20_000, refetchIntervalInBackground: false })

/**
 * Mutation that refreshes everything that may show the changed data before it resolves,
 * so the spinner stays until the screen already shows the new value.
 */
export function useAction<TVars, TResult = unknown>(fn: (v: TVars) => Promise<TResult>, opts: { success?: string | ((r: TResult) => string); invalidate?: QueryKey[]; onSuccess?: (r: TResult, v: TVars) => void } = {}) {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r, v) => {
      const list = opts.invalidate ?? [['today'], ['calendar'], ['appointment'], ['clients'], ['client'], ['money'], ['payroll'], ['earnings'], ['notifications']]
      await Promise.all(list.map(k => qc.invalidateQueries({ queryKey: k })))
      if (opts.success) toast(typeof opts.success === 'function' ? opts.success(r) : opts.success)
      opts.onSuccess?.(r, v)
    },
    onError: e => toast(errorMessage(e), 'error'),
  })
}

export function useSaveSetting<K extends keyof Settings>(key: K) {
  return useAction((value: Partial<Settings[K]>) => api<Settings[K]>(`admin/settings/${key}`, { method: 'PUT', body: value }), { success: 'Guardado', invalidate: [keys.bootstrap] })
}

/** Sign out: ends the session on the server, forgets all cached data and shows the login. */
export function useLogout() {
  const qc = useQueryClient()
  const toast = useToast()
  const [loading, setLoading] = useState(false)
  async function logout() {
    setLoading(true)
    try {
      await api('auth/logout', { body: {} })
      // Ask again who is signed in (nobody → the login shows), then forget everything else.
      await qc.resetQueries({ queryKey: keys.auth })
      qc.removeQueries({ predicate: q => q.queryKey[0] !== keys.auth[0] })
    } catch (e) {
      toast(errorMessage(e), 'error')
      setLoading(false)
    }
  }
  return { logout, loading }
}
