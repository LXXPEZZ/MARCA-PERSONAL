# Sistema de diseño de ALM Performance

Minimalista, oscuro y sobrio. El azul cobalto se usa poco y solo para lo importante.
Los valores viven en `src/index.css` (bloque `@theme`); este documento explica cómo usarlos.

## Color

| Token | Valor | Uso |
| --- | --- | --- |
| `bg` | #0a0a0b | Fondo de la app |
| `surface` | #111113 | Barra lateral, barra inferior |
| `card` | #18181b | Tarjetas |
| `raised` | #202024 | Elementos sobre tarjetas, estado activo de la navegación |
| `line` | #26262b | Bordes de 1 px |
| `fg` / `muted` / `faint` | #f4f4f5 / #a1a1aa / #8a8a93 | Texto principal, secundario y terciario |
| `accent` | #4f7cff | Detalles, iconos activos, enlaces |
| `accent-strong` | #3d6bf5 | Botón principal (contraste AA con texto blanco) |
| `success` / `warning` / `danger` | #3dd68c / #f5b841 / #ff6b6b | Estados; nunca decorativos |

Regla: una pantalla tiene como mucho **un** botón principal azul.

**ALM Nutrition** usa verde lima (#A3E635) como acento, solo dentro del módulo: la clase `.theme-nutrition` redefine
`accent`, `accent-strong`, `accent-soft` y `on-accent` (texto oscuro sobre el lima). Todo lo demás es igual.

## Tipografía

- **Archivo** (titulares y botones): peso 700–800, `tracking-tight` en títulos grandes.
- **Inter** (texto): 400–500; números con `tabular` para que no bailen.
- Etiquetas pequeñas en mayúsculas (`Eyebrow`): 11 px, espaciado 0,12 em, color acento.

## Espacio y forma

- Escala de Tailwind (múltiplos de 4 px). Márgenes laterales: 20 px en móvil, 32 px en ordenador.
- Radios: tarjetas 20 px, botones 12 px (16 px los grandes), navegación 12 px.
- Sin sombras: la profundidad se marca con el color de fondo y un borde de 1 px.

## Movimiento

- `animate-enter`: aparece subiendo 8 px en 420 ms (curva suave). Cada pantalla entra así.
- `delay-1` … `delay-4`: escalonan elementos de 60 en 60 ms.
- Se desactiva todo si el móvil pide reducir el movimiento.

## Navegación

- **Ordenador (≥1024 px):** barra lateral fija con logo, secciones y tarjeta de usuario con cerrar sesión.
  La sección activa lleva fondo `raised`, icono azul y una línea azul a la izquierda.
- **Móvil:** cabecera con logo e iniciales, y barra inferior con iconos; la activa lleva una píldora azul suave.
- Entrenador y cliente comparten la misma estructura (`src/app/AppShell.tsx`) con secciones distintas.
  El contenido del cliente es más estrecho (máx. 672 px) para leerse cómodo.
- Solo aparecen secciones que funcionan. Cada sección nueva se añade a la lista `nav` de su layout.

## Componentes base (`src/components/ui`)

`Button` (primary, secondary, ghost, danger), `Card`, `Eyebrow`, `Field`, `Notice`, `EmptyState`, `Icon`
(iconos de línea propios, 1,8 px), `Logo` (horizontal, vertical, símbolo), `Spinner`.
