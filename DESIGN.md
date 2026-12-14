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
- Portada: las líneas entran una tras otra (`.hero-in`). Secciones: aparecen al hacer scroll con `animation-timeline: view()` (`.reveal`).
- Hojas inferiores en el celular, panel lateral en escritorio. Todo respeta "reducir movimiento".
