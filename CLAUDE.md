# Alma Nails Spa — guía para Claude

Agenda del equipo + página de reservas + caja, inventario y nómina para Alma Nails Spa (spa de uñas con varias manicuristas, Armenia, Quindío).
Nació como copia del proyecto `tatiana-arias-studio` (mismo stack), con equipo, roles, comisiones y productos.
**Lee primero `docs/SPEC.md` (qué se construye) y `DESIGN.md` (cómo se ve).** Hoy es un **demo local** para la cotización.

## Stack
Vite + React 19 + TypeScript + TanStack Router/Query + Tailwind 4 · Cloudflare Worker (`worker/`, solo `/api/*` y `/media/*`) · D1 (`migrations/`) · Workers KV (fotos) · Cron Triggers + Web Push.

## Reglas
- Hablar con Sebastián en **español**; el código, los nombres y los commits van en **inglés**.
- **pnpm** siempre (nunca npm). Nunca `git push`, merge ni PR: Sebastián hace los push. Commits locales sí.
- Ramas: `feat/…`, `fix/…`, `chore/…` desde `develop`. Sugerir siempre el nombre de la rama.
- Antes de un commit: `pnpm typecheck` y `pnpm build` sin errores.
- **Roles:** cada ruta de `/api/admin/*` pasa por `worker/roles.ts`. Una manicurista solo ve sus citas (`ownScope`). Nunca confiar solo en ocultar botones.
- **Disponibilidad por manicurista:** `worker/data.ts` (`slotsForDays`, `pickStaff`). Un horario está libre si al menos una manicurista que hace esos servicios está libre.
- **WhatsApp:** solo enlaces `wa.me` con el mensaje prellenado. Nunca la API de Meta, bots ni librerías no oficiales.
- `scripts/demo-seed.mjs` y `worker/demo.ts` son solo para el demo (`DEMO_MODE=1` en `.dev.vars`). No usarlos en producción.
- Mobile-first, correcto también en escritorio. Estados de carga en cada botón que haga peticiones, esqueletos en las listas, sin `<select>` nativo, sin código muerto.
- Animaciones con Motion, siempre desde `src/components/motion.tsx` (ver "Movimiento" en `DESIGN.md`): nada aparece ni desaparece de golpe.
- Fechas: guardar en UTC ISO y mostrar en America/Bogota. Dinero: enteros en pesos.
- D1 permite máximo 100 variables por consulta: los `IN (...)` grandes van por partes.
- Explicar el porqué de los cambios de seguridad e infraestructura: Sebastián está aprendiendo.
