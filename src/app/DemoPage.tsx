import { Link } from '@tanstack/react-router'
import { BellRing, CalendarPlus, CreditCard, ExternalLink, Sun, XCircle } from 'lucide-react'
import { formatMoney, formatShortDate, formatTime } from '@shared/format'
import type { AppointmentSummary } from '@shared/types'
import { api } from '@/lib/api'
import { useAction } from '@/lib/queries'
import { Button, Card } from '@/components/ui'
import { SubPage } from './More'
import { EnablePushCard, usePushState } from './NotificationsPage'

/**
 * Demo only (DEMO_MODE=1): actions that behave like a real client or the daily schedule,
 * so the owner sees the notifications arrive during the presentation.
 */
export function DemoPage() {
  const push = usePushState()
  const keys = [['today'], ['calendar'], ['notifications'], ['appointment']]
  const booking = useAction(() => api<AppointmentSummary>('admin/demo/simulate-booking', { body: {} }), {
    invalidate: keys,
    success: a => `Reserva de prueba: ${a.clientName}, ${formatShortDate(a.startsAt)} ${formatTime(a.startsAt)}${a.staffName ? ` con ${a.staffName}` : ''}`,
  })
  const cancel = useAction(() => api('admin/demo/simulate-cancel', { body: {} }), { invalidate: keys, success: 'Una clienta canceló (prueba)' })
  const payment = useAction(() => api<{ clientName: string; amount: number; reference: string }>('admin/demo/simulate-payment', { body: {} }), {
    invalidate: keys,
    success: r => `${r.clientName} pagó ${formatMoney(r.amount)} en línea (ref. ${r.reference})`,
  })
  const morning = useAction(() => api('admin/demo/morning', { body: {} }), { invalidate: keys, success: 'Resumen enviado a la recepción y a cada manicurista' })
  return (
    <SubPage title="Probar el sistema" intro="Haz como si fueras una clienta y mira cómo le llegan los avisos al equipo: en la campanita de la app y como notificación del celular o computador.">
      <EnablePushCard />
      {push.data === 'on' && <p className="rounded-2xl bg-sage/15 px-4 py-3 text-sm">✅ Notificaciones activas en este dispositivo: los avisos te van a sonar.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <CalendarPlus className="size-6 text-clay" />
          <div>
            <p className="font-semibold">Una clienta reserva en línea</p>
            <p className="text-sm text-muted">Crea una reserva “por confirmar” en los próximos días, como si llegara desde Instagram. Avisa a recepción y a la manicurista.</p>
          </div>
          <Button className="mt-auto" loading={booking.isPending} onClick={() => booking.mutate(undefined)}>
            Simular reserva
          </Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <XCircle className="size-6 text-clay" />
          <div>
            <p className="font-semibold">Una clienta cancela</p>
            <p className="text-sm text-muted">Cancela una cita próxima desde su link. El espacio se libera y la lista de espera se entera.</p>
          </div>
          <Button className="mt-auto" variant="soft" loading={cancel.isPending} onClick={() => cancel.mutate(undefined)}>
            Simular cancelación
          </Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <CreditCard className="size-6 text-clay" />
          <div>
            <p className="font-semibold">Una clienta paga en línea</p>
            <p className="text-sm text-muted">Paga el abono o la cita completa con Nequi, PSE o tarjeta. La cita queda confirmada sola y el pago aparece en Dinero.</p>
          </div>
          <Button className="mt-auto" variant="soft" loading={payment.isPending} onClick={() => payment.mutate(undefined)}>
            Simular pago en línea
          </Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <Sun className="size-6 text-clay" />
          <div>
            <p className="font-semibold">Resumen de las 7 a. m.</p>
            <p className="text-sm text-muted">El que llega todos los días: el total del spa para recepción y a cada manicurista su propia agenda.</p>
          </div>
          <Button className="mt-auto" variant="soft" loading={morning.isPending} onClick={() => morning.mutate(undefined)}>
            Enviar resumen ahora
          </Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <BellRing className="size-6 text-clay" />
          <div>
            <p className="font-semibold">Reserva real desde la página</p>
            <p className="text-sm text-muted">Abre la página de reservas en otra pestaña o en el celular, separa una cita y mira llegar el aviso aquí.</p>
          </div>
          <a href="/" target="_blank" rel="noopener" className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-full bg-surface px-4 font-semibold ring-1 ring-nude hover:bg-blush/60">
            <ExternalLink className="size-4" /> Abrir la página de reservas
          </a>
        </Card>
      </div>
      <p className="text-sm text-muted">
        Para ver los avisos como manicurista, cierra sesión en <Link to="/app/mas/cuenta" className="font-semibold text-clay underline">Mi cuenta</Link> y entra como Jaritza en otra ventana.
      </p>
    </SubPage>
  )
}
