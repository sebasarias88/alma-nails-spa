import type { MessageKey, MessageTemplates, Settings } from './types'

export const defaultMessages: MessageTemplates = {
  confirm: 'Hola {nombre} 🤎 Tu cita en Alma quedó confirmada para el {fecha} a las {hora} con {manicurista}.\nServicio: {servicios}.\n\nAquí puedes ver tu cita: {link_cita}\n📍 {direccion}\n¡Te esperamos! ✨',
  reminderDayBefore: 'Hola {nombre} 🤎 Te recordamos tu cita de mañana {fecha} a las {hora} con {manicurista} ({servicios}).\nSi tienes algún cambio, avísanos por aquí. ¡Te esperamos en Alma! ✨',
  reminderSameDay: 'Hola {nombre} ✨ Hoy te esperamos a las {hora} para tu {servicios}. 📍 {direccion}',
  depositRequest: 'Hola {nombre} 🤎 Para separar tu cita del {fecha} a las {hora} te pedimos un abono de {abono}.\n\n{datos_pago}\n\nNos envías el comprobante por aquí y te confirmamos. ¡Gracias!',
  depositReceived: 'Hola {nombre} ✨ Recibimos tu abono de {abono}. Tu cita del {fecha} a las {hora} queda confirmada. ¡Gracias! 🤎',
  rescheduled: 'Hola {nombre} 🤎 Tu cita quedó para el {fecha} a las {hora} ({servicios}).\nPuedes verla aquí: {link_cita}',
  cancelled: 'Hola {nombre}, tu cita del {fecha} a las {hora} quedó cancelada. Cuando quieras agendamos de nuevo 🤎',
  retouch: 'Hola {nombre} 🤎✨ Ya te toca el retoque de tus uñitas. ¿Te separamos un espacio esta semana? También puedes reservar aquí: {link_reservas}',
  birthday: '¡Feliz cumpleaños, {nombre}! 🎂🤎 Que tengas un día hermoso. Te esperamos en Alma para consentirte — Alma Nails Spa',
  missYou: 'Hola {nombre} 🤎 ¡Hace rato no te vemos! Cuando quieras consentir tus manos, aquí estamos. Reserva aquí: {link_reservas}',
  review: 'Hola {nombre} ✨ Gracias por venir a Alma. Si te gustó el resultado, nos ayudarías mucho dejando tu opinión aquí: {link_resena} 🤎',
  waitlist: 'Hola {nombre} 🤎 Se liberó un espacio el {fecha}. ¿Lo quieres? Reserva aquí: {link_reservas}',
  paymentRequest: 'Hola {nombre} 🤎 El valor de tu servicio es {precio}. Puedes pagar por:\n\n{datos_pago}\n\n¡Gracias por venir a Alma! ✨',
}

export const messageLabels: Record<MessageKey, string> = {
  confirm: 'Confirmación de cita',
  reminderDayBefore: 'Recordatorio (día antes)',
  reminderSameDay: 'Recordatorio (mismo día)',
  depositRequest: 'Pedir abono',
  depositReceived: 'Abono recibido',
  rescheduled: 'Cita reprogramada',
  cancelled: 'Cita cancelada',
  retouch: 'Te toca retoque',
  birthday: 'Feliz cumpleaños',
  missYou: 'Te extrañamos',
  review: 'Pedir reseña',
  waitlist: 'Se liberó un espacio',
  paymentRequest: 'Datos para pagar',
}

export const defaultSettings: Settings = {
  notifications: { newBooking: true, cancelled: true, waitlist: true, morningSummary: true, pendingReminder: true, eveningReminder: true },
  payments: { accounts: [] },
  business: {
    name: 'Alma Nails Spa',
    tagline: 'Elegancia que se nota en tus manos',
    whatsapp: '573218018456',
    instagram: 'spaalmanails',
    city: 'Armenia, Quindío',
    address: 'Cra. 19 # 22N-51, Local 11, Brisas de Laureles',
    directions: null,
    mapsUrl: null,
    coords: null,
    googleReviewUrl: null,
  },
  booking: { slotStepMin: 30, bufferMin: 15, minNoticeHours: 3, maxDaysAhead: 45, clientCancelHours: 24, maxPendingPerPhone: 2, remindUnconfirmedHours: 2, workOnHolidays: false },
  deposits: { enabled: false, mode: 'fixed', value: 20000, roundTo: 1000, seasons: [], autoAlwaysAfterNoShows: null, paymentInstructions: null },
  loyalty: { enabled: false, everyN: 10, rewardType: 'percent', rewardValue: 20 },
  goals: { monthlyIncome: null },
  policies: { text: '' },
  messages: defaultMessages,
}

export const settingKeys = Object.keys(defaultSettings) as (keyof Settings)[]
