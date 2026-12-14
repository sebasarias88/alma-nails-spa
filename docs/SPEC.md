# Alma Nails Spa — Sistema de agenda, caja y equipo

Documento maestro. Si algo cambia, se actualiza aquí primero.

- **Clienta:** Alma Nails Spa · @spaalmanails · WhatsApp 321 801 8456 · Cra. 19 # 22N-51, Local 11, Brisas de Laureles, Armenia.
- **Negocio:** spa de uñas con recepción y varias manicuristas; pedicure spa con sillas de hidromasaje, servicios para caballeros y niñas, venta de productos y kits de regalo.
- **Estado:** demo local para la cotización. Precios, duraciones, nombres del equipo (salvo Jaritza) y datos de clientas son **inventados** y editables.

## 1. Partes del sistema

| | Página pública | App del equipo |
|---|---|---|
| Ruta | `/`, `/cita/:token`, `/pagar` | `/app/*` |
| Quién | Clientas (desde el link de Instagram) | Dueña, recepción y manicuristas, cada una con su usuario |

Mismo stack que el proyecto de Tatiana: Vite + React + Cloudflare Worker + D1 + KV + Web Push, todo en la capa gratis de Cloudflare.

## 2. Roles (los valida el servidor: `worker/roles.ts`)

| | Dueña | Recepción | Manicurista |
|---|---|---|---|
| Agenda | Todas | Todas | Solo la suya |
| Crear / mover / cobrar citas | ✔ | ✔ | Solo marcar "llegó", notas y fotos |
| Clientas | ✔ | ✔ | Ve las fichas (sin editar) |
| Caja e inventario | ✔ | ✔ | Ve insumos y registra uso |
| Dinero, nómina, equipo, ajustes | ✔ | — | — |
| Mis ganancias | — | — | ✔ |

## 3. Agenda por manicurista

- Cada manicurista tiene: servicios que hace (o todos), días de trabajo (dentro del horario del spa), color y bloqueos propios.
- Un horario está libre si **al menos una** manicurista que hace esos servicios está libre. Al reservar con "la que esté libre", el sistema asigna a la que tenga menos citas ese día.
- Si la clienta eligió a alguien (`staff_requested`), al reprogramar se intenta mantener; si no, se busca otra libre.
- Bloqueos: para todo el spa (cerrado) o para una persona (almuerzo, cita médica, vacaciones).
- Doble verificación contra reservas simultáneas por manicurista.

## 4. Nómina y comisiones (`worker/team.ts`)

Por periodo (quincena actual, anterior, mes):
- **Comisión de servicios:** % sobre lo que pagó la clienta por sus citas terminadas (sin propina). Las de obsequio no cuentan.
- **Propinas:** 100% para quien hizo el servicio.
- **Venta de productos:** % para quien vendió.
- **Salario / básico:** proporcional a los días transcurridos del periodo (modos: comisión, salario fijo, básico + comisión).
- **Bonos y descuentos**; **vales** (adelantos) y **pagos de quincena** se restan de lo que falta por pagar.
- Dinero muestra la ganancia del negocio después de pagarle al equipo.

## 5. Caja e inventario

- **Productos** de venta (precio, costo, margen, stock, mínimo, código, categoría) con movimientos: compra (también gasto en Dinero), venta, ajuste, devolución.
- **Vender:** carrito, clienta opcional, quién vendió, medio de pago y descuento. Al vender se descuenta el stock y se avisa si algo queda por debajo del mínimo.
- **Insumos** del equipo (esmaltes, base rubber, acetona, desechables…) con "usé 1" y "compré".
- **Ventas** del día, semana o mes, con anulación (devuelve las unidades).

## 6. Notificaciones

Cada aviso se guarda en la campanita de la app y se envía por Web Push a quien corresponde:
- Nueva reserva / cancelación → recepción y dueña + la manicurista asignada.
- 7 a. m. → resumen del spa y uno por manicurista con su día.
- 10 a. m., 2 p. m., 6 p. m. → reservas por confirmar; 6 p. m. → recordatorios de mañana.
- Producto por agotarse.

## 7. Catálogo inicial (editable en Más → Servicios)

Manos (semipermanente, base rubber, dipping, dipping + ojo de gato, soft gel, press on, poligel, tradicional) · Pies (pedicure spa, + semipermanente, combo) · Spa y cuidado (parafina, ritual de pies) · Caballeros · Niñas · Adicionales (retiro, francés, diseño a mano, carey, ojo de gato, cromado, cristales, 3D, parafina).
Horario inicial: lunes a viernes 8:00–19:00, sábado 8:00–18:00, domingo cerrado.

## 8. WhatsApp — cero riesgo

Solo enlaces `wa.me` con el mensaje prellenado; la persona revisa y toca enviar. Plantillas editables con `{nombre}`, `{fecha}`, `{hora}`, `{servicios}`, `{manicurista}`, `{precio}`, `{abono}`, `{link_cita}`, `{direccion}`…
