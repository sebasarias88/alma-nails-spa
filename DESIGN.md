# Diseño — Alma Nails Spa

## Ambiente
Spa de uñas cálido y elegante, como el local: paredes blancas, **arcos color caramelo con luz LED cálida**, madera,
el logo en **terracota** y los uniformes **chocolate**. Las destacadas de Instagram son beige/arena con íconos terracota.
Lema: *"Elegancia que se nota en tus manos"* · firma *"Desde el ser"*. Emojis de la marca: 🤎✨.

- Modo claro, fondo crema cálido (nunca blanco puro de fondo general).
- El **arco** es el motivo visual: fotos y tarjetas con forma de arco (clases `.arch`, `.arch-tall`, `.arch-wide`) y un halo caramelo (`.arch-glow`).
- Nada de degradados morados, tarjetas dentro de tarjetas ni look genérico de IA.

## Logo
Redibujado en vector desde el letrero del spa: `src/components/brand.tsx` (`AlmaMark`, `AlmaLogo`) y archivos en `public/brand/`.
Hereda el color del texto (`currentColor`). Pendiente: cuando Alma entregue su archivo original, reemplazar los trazos.

## Paleta (tokens en `src/styles.css`)
| Token | Hex | Uso |
|---|---|---|
| cream | #FAF6F1 | Fondo general |
| surface | #FFFFFF | Tarjetas, hojas |
| blush | #F4EAE1 | Rellenos suaves, chips seleccionados |
| nude | #E7D8CA | Bordes y divisores |
| sand | #CDB497 | "Por confirmar", detalles |
| caramel | #C4834A | Luz de los arcos, textos script |
| clay | #8E3B2E | Terracota del logo: botón principal, foco, "confirmada" |
| cocoa | #4A3128 | Chocolate: superficies oscuras (pie de página, totales) |
| ink | #2E211C | Texto |
| muted | #7A6A60 | Texto secundario |
| sage | #6F8F78 | Terminada / dinero que entra |
| danger | #B4433F | Cancelar, errores |
| whatsapp | #1F8F4E | Botones de WhatsApp |

Cada manicurista tiene su color (agenda, avatares, barras).

## Tipografía
- **Bodoni Moda** (display): títulos y cifras grandes. Alto contraste, como el "Alma" del letrero.
- **Pinyon Script**: solo frases cortas de acento ("Desde el ser", "Hecho en Alma").
- **Jost** (UI): todo lo demás. Mínimo 16 px en inputs.

## Movimiento
Con **Motion** (`motion`, la librería antes llamada Framer Motion). Todo pasa por `src/components/motion.tsx`: tiempos, curvas y componentes listos. No se importa `motion/react` en otros archivos.

- **Tiempos:** entradas suaves de ~0,26 s con frenado al final (`ease`), salidas más rápidas (~0,16 s). Resortes (`spring`) solo en piezas pequeñas: checks, contadores, el interruptor, los indicadores que se deslizan.
- **Solo opacidad y transform** (nunca width/height/top), para que vaya a 60 fps en cualquier celular. La excepción es `Collapse`, que anima la altura a propósito.
- **Qué usar:**
  - `Sheet` (ui.tsx): ya anima sola. Sube en el celular (y se cierra arrastrándola hacia abajo) y entra por la derecha en escritorio, con salida animada.
  - `PageIn`: entrada de cada pantalla de la app. Ya está en `AppShell`.
  - `ListItem` dentro de `<AnimatePresence initial={false}>`: listas vivas (citas, clientas). Lo nuevo entra, lo que sale se desvanece y el resto se acomoda sin saltar.
  - `Stagger` + `StaggerItem`: grupos que aparecen uno tras otro la primera vez (login, menú, equipo de hoy).
  - `Swap`: cambiar una vista por otra (pasos de la reserva, vistas de la ficha de cita, etapas del pago). Con `order` se desliza hacia adelante o hacia atrás.
  - `Reveal`: secciones de la página pública que suben al hacer scroll. `Pop`: el check de "listo" o "pago aprobado".
  - Indicadores que se deslizan con `layoutId`: menú lateral, barra inferior y `Segmented`.
- **Rendimiento:** `LazyMotion` carga el motor de animaciones en un archivo aparte (`motion-features.ts`) después de pintar la página.
- **Accesibilidad:** si el celular tiene "reducir movimiento", todo cambia al instante (`reducedMotion="user"`).
