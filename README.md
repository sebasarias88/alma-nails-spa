# Alma Nails Spa

Agenda del equipo, reservas en línea, caja, inventario y nómina para **Alma Nails Spa** (@spaalmanails · Brisas de Laureles, Armenia).
Ver `docs/SPEC.md` (qué hace) y `DESIGN.md` (cómo se ve).

## Demo local (para la presentación)

```bash
pnpm install
pnpm demo      # crea llaves de notificaciones locales, borra la base LOCAL y carga los datos de demo
pnpm dev       # http://localhost:5173  (página pública)  ·  http://localhost:5173/app  (equipo)
```

`pnpm demo` se puede correr las veces que quieras: siempre deja la agenda "viva" alrededor del día de hoy
(citas de las últimas semanas, la agenda de hoy a medio hacer, la quincena con comisiones y vales).
Si `pnpm dev` está corriendo, detenlo antes de `pnpm demo` y vuelve a arrancarlo.

**Cuentas de demo** (contraseña `alma2026`; en la pantalla de ingreso hay botones para entrar con un toque):

| Rol | Correo | Qué ve |
|---|---|---|
| Dueña | admin@almanails.demo | Todo: dinero, nómina, equipo, ajustes |
| Recepción | recepcion@almanails.demo | Agenda de todas, clientas, caja e inventario. No ve dinero ni nómina |
| Manicurista | jaritza@ · valentina@ · sofia@almanails.demo | Solo su agenda, sus clientas del día y sus ganancias |

**Probar notificaciones:** entra como dueña o recepción → **Más → Probar el sistema**.
Ahí se simula una reserva en línea, una cancelación o el resumen de las 7 a. m. El aviso llega a la campanita
de la app al instante, y como notificación del navegador si la activas en **Más → Notificaciones** (Chrome en el Mac funciona en `localhost`).
También puedes reservar de verdad desde la página pública en otra pestaña.

## Qué hay

- **Página pública** (`/`): galería de trabajos, servicios con precios, equipo, el spa, horario y ubicación. Reserva en 5 pasos (servicios → manicurista o "la que esté libre" → día → hora → datos). Solo muestra horas libres de quien puede hacer esos servicios.
- **App del equipo** (`/app`), con permisos por rol que valida el servidor:
  - **Hoy:** el día del spa y de cada manicurista, por confirmar, recordatorios, cumpleaños, stock bajo.
  - **Agenda:** vista por columnas (una por manicurista), semana, mes y lista. Bloqueos para todo el spa o para una persona.
  - **Clientas:** ficha, historial, fotos, manicurista preferida.
  - **Caja e inventario:** venta de productos en recepción (con comisión para quien vende), productos, insumos y ventas del día.
  - **Dinero:** ingresos (servicios + productos), gastos, lo que trajo cada manicurista y la ganancia después de pagarle al equipo.
  - **Equipo y nómina:** manicuristas (servicios que hace, días, color, acceso a la app) y nómina quincenal calculada sola: comisión, propinas, básico, ventas, vales, bonos y descuentos.
  - **Mis ganancias:** cada manicurista ve lo suyo.
- **Notificaciones:** campanita en la app + Web Push. Nueva reserva y cancelación (a recepción y a la manicurista asignada), resumen de las 7 a. m. (uno general y uno por manicurista), producto por agotarse.
- WhatsApp solo con enlaces `wa.me` y el mensaje prellenado: nunca se envía nada automático desde el número del spa.

## Producción (cuando Alma acepte)

Igual que el proyecto de Tatiana: todo en la capa gratis de Cloudflare, en una cuenta a nombre de Alma.

```bash
pnpm wrangler login                         # con la cuenta de Alma
pnpm wrangler d1 create alma-nails-spa      # copia el database_id → wrangler.jsonc
pnpm wrangler kv namespace create MEDIA_KV  # copia el id → wrangler.jsonc
pnpm db:migrate                             # tablas + catálogo inicial (sin datos de demo)
pnpm setup:push                             # llaves de notificaciones
pnpm run deploy
```

La primera visita a `/app` crea la cuenta de la dueña; después ella da acceso a cada persona en **Más → Equipo**.
En producción no existe `DEMO_MODE`: no aparecen las cuentas de demo ni las herramientas de prueba.
