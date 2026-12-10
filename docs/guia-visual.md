# Guía visual

Documento de referencia para cualquier cambio de interfaz. Antes de tocar una
pantalla, revisa esta guía y reutiliza los componentes existentes.

## Principios

- Solo presentación: no cambiar lógica de negocio, permisos ni acciones.
- El panel, `/admin` y las pantallas públicas de reserva, confirmación,
  cancelación, login e invitación usan el tema oscuro `.panel-theme`; la raíz
  `/` conserva el tema base.
- El texto de interfaz va en español, con tuteo y frases cortas.
- El dinero se muestra con `formatMxn` (centavos enteros).
- La cabecera, la barra lateral y la barra inferior viven en el layout
  (`PanelShell`/`AdminShell` dentro de los guards). Las páginas solo renderizan
  contenido; nunca vuelven a montar el cascarón.

## Tokens

Definidos en `src/app/globals.css`.

| Token | Uso |
| --- | --- |
| `background` / `foreground` | Fondo y texto base del shell. |
| `card` | Tarjetas, listas y formularios. |
| `muted` / `muted-foreground` | Texto secundario y esqueletos. |
| `brand` (`#2563EB`) | Botón primario, cifra destacada, barra activa. |
| `brand-bright` | Enlaces, iconos y cifras sobre fondo oscuro. |
| `brand-muted` | Fondo del estado activo y de los iconos de acento. |
| `barber-red` (`#E11D48`) | Acento de marca, nunca para errores. |
| `status-confirmed/completed/noshow/cancelled` | Estados de cita. |
| `border` | Separadores y bordes de tarjeta. |
| `radius` | `0.75rem` en el panel; usa `rounded-xl`/`rounded-2xl`. |

Tipografía: Inter en `.panel-theme`; jerarquía `text-2xl` (título de pantalla),
`text-base` (título de tarjeta), `text-sm` (cuerpo), `text-[11px]`
(metadatos). Usa `tabular-nums` para cifras y horas.

## Componentes base

- `src/components/ui/button.tsx`: botones. Incluye `active:scale-95`.
- `src/components/ui/card.tsx`: tarjetas de contenido.
- `src/app/_components/page-header.tsx`: título y descripción de pantalla.
- `src/app/_components/empty-state.tsx`: icono + mensaje + acción opcional.
- `src/app/_components/skeleton.tsx`: bloque con shimmer.
- `src/app/_components/nav-link.tsx`: enlace con estado activo inmediato.
- `src/app/_components/animated-number.tsx`: contador animado (motion).
- `src/app/_components/public-shell.tsx`: cascarón oscuro de las pantallas
  públicas, con `PublicHeader` y `PublicHeaderSkeleton`.
- `src/app/_components/password-input.tsx`: contraseña con botón para mostrar u
  ocultar.
- `src/app/_components/copy-path-button.tsx`: copia una ruta de gestión al
  portapapeles con confirmación breve.
- `src/app/panel/_components/skeletons.tsx` y
  `src/app/admin/_components/skeletons.tsx`: esqueletos por módulo.
- `src/app/panel/_components/panel-shell.tsx` y
  `src/app/admin/_components/admin-shell.tsx`: cascarón persistente.

## Pantallas públicas

- Los mockups de Stitch viven en `docs/diseno/publico/` y son referencia visual;
  no copies su HTML ni introduzcas otro sistema de estilos.
- Usa `PublicShell` para el fondo, la tipografía y los tokens oscuros. Las
  cabeceras con marca usan `PublicHeader`; si no existe logo, muestra las
  iniciales del negocio.
- La reserva se divide en cuatro pasos con barra de resumen fija; en móvil
  evita columnas y deja una sola columna con objetivos táctiles de al menos
  44 px.
- Refleja solo funciones reales. Si el mockup promete una acción que no existe
  en el producto, omítela y anótalo en la bitácora.
- `/[slug]/cita/confirmada` y `/cancelar/[token]` usan el mismo cascarón; los
  estados inválidos muestran una tarjeta centrada con una salida clara.
- Los esqueletos públicos conservan la forma de la tarjeta, el resumen y la
  rejilla de horarios; no uses un bloque genérico.

## Movimiento

- Duración 150–300 ms para microinteracciones; hasta 700 ms para contadores.
- Easing suave: `cubic-bezier(0.22, 1, 0.36, 1)`.
- Entrada de tarjetas: `fade` + desplazamiento de 8 px, escalonada 40–60 ms.
- Contadores: animar el valor, no el layout; el número final es accesible.
- Barras de la gráfica: crecen con `scaleY` desde la base.
- Hojas y diálogos: `fade` + `scale`/`slide` corto.
- Botones: `active:scale-95`; chips e interruptores con `transition-colors`.
- Toda animación debe respetar `prefers-reduced-motion: reduce`.
- Usa CSS para lo simple. Para contadores se usa `motion` en un componente
  cliente pequeño; no agregues dependencias para animaciones que CSS resuelve.

## Esqueletos

- Cada `loading.tsx` debe tener la forma de su pantalla: mismas tarjetas,
  filas y columnas, no un bloque genérico.
- El esqueleto de módulo es solo contenido; el cascarón ya está en el layout.
- Usa `Skeleton` (shimmer) y `aria-hidden="true"` en el contenedor.
- Mantén el `Suspense` de la página y el `await connection()`; el esqueleto es
  el fallback.
- El fallback del layout es `ShellSkeleton` y solo se ve en la primera carga.

## Estados vacíos

- Icono Lucide en un círculo `bg-brand-muted text-brand-bright`.
- Título corto y útil, por ejemplo "No hay citas hoy".
- Descripción que explique qué hacer, sin culpar al usuario.
- Acción cuando exista: "Nueva cita", "Crear la primera", "Ir a barberos".
- No mostrar cifras ni datos ficticios.
