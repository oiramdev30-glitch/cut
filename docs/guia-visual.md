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
- `src/app/panel/_components/panel-mobile-drawer.tsx`,
  `panel-nav-sections.tsx` y `panel-nav-icons.ts`: botón ☰ y drawer lateral móvil
  con `role="dialog"`, secciones agrupadas, enlace público con copiar y cierre
  con overlay, X, Escape y foco devuelto. El sidebar de escritorio reutiliza
  `PanelNavSections` con los mismos grupos de `panelNavGroups` en
  `src/lib/navigation.ts`; no dupliques listas de enlaces en pantallas ni
  componentes. El servidor decide la visibilidad con `esDueno(context)` de
  `src/server/permissions.ts` y pasa un booleano; la UI no compara roles.
  En móvil la barra inferior muestra Inicio, Agenda, Servicios y Horarios para
  el dueño (Inicio, Agenda y Horarios para el barbero) con el mismo estado
  activo y `NavigationFeedback`; el resto vive en el drawer. Los objetivos
  táctiles miden al menos 44 px y las animaciones de apertura/cierre duran
  180–220 ms y se desactivan con `prefers-reduced-motion`. Los enlaces del
  drawer usan `NavLink`, por lo que respetan `UnsavedChangesProvider` y solo
  cierran el drawer después de confirmar la salida.

### Títulos de grupo de la navegación

- Los títulos de grupo (Operación, Tu negocio, Cuenta) son etiquetas de sección
  no interactivas: `<h3>` de 11 px, mayúsculas, `tracking-widest`, peso medio y
  color `text-muted-foreground/70` (más tenue que las opciones), sin icono, sin
  fondo, sin hover, sin `cursor-pointer`, sin foco y sin transición.
- Van alineados al borde del contenedor (sin la sangría `px-3` de las opciones)
  y usan `select-none`. Cada grupo es un `<section role="group">` con
  `aria-labelledby` apuntando al `id` del `<h3>`.
- Entre grupos hay `mt-4 border-t border-border/60 pt-4` (16 px de aire arriba
  del título); el primer grupo no lleva separador. Las opciones conservan su
  `min-h-11`, `px-3`, `rounded-xl` y el resaltado activo.
- El patrón vive una sola vez en `PanelNavSections`
  (`src/app/panel/_components/panel-nav-sections.tsx`) y lo comparten el drawer
  móvil y el sidebar de escritorio; la fuente de datos sigue siendo
  `panelNavGroups` en `src/lib/navigation.ts`. No agregues iconos ni estilos de
  interacción a los títulos de grupo.

### Controles base: select, fecha, hora, confirmación y toast

- `src/components/ui/select.tsx`: `Select` propio sobre el primitivo de
  Radix (sin `<select>` nativo en el código). Trigger e ítems de al menos
  44 px (`min-h-11`), icono `ChevronDown`, ítem activo resaltado con
  `bg-brand-muted` y marca, teclado y `aria-*` de Radix, contenido con
  `panel-theme` porque se portaliza. Radix no admite valores vacíos:
  usa un centinela (`"__todos"`, `"__ninguno"`, `"__todos"` en filtros)
  y mapéalo a `""`/`undefined` en el sitio de uso. Con `name`, el valor
  viaja en formularios igual que antes (input oculto de Radix) y
  `disabled` lo omite, como el `<select>` deshabilitado original.
- `src/components/ui/date-picker.tsx`: `DatePicker` con Popover +
  `react-day-picker` (español, semana desde lunes), hoja inferior en
  móvil (`<640px`), día seleccionado en `brand`, hoy marcado y días
  fuera de `[desde, hasta]` deshabilitados. Encabezado en una sola fila
  centrada (flecha anterior de 36px con icono de 16px, "Mes Año", flecha
  siguiente, `gap-2`); el botón cerrar (X) va aislado en la esquina
  superior derecha (36px) sin solaparse con flechas ni título, tanto en
  el popover de escritorio como en la hoja móvil. Al abrir, el foco va
  al día seleccionado (o a hoy) y el anillo solo aparece con
  `focus-visible` (teclado). El pie ("Hoy"/"Limpiar") deja margen inferior
  con `env(safe-area-inset-bottom)`. Es el único calendario de la app:
  cualquier ajuste de encabezado se hace ahí, sin duplicar estilos.
  Props obligatorias:
  `hoy` ("YYYY-MM-DD") calculado en el servidor en la zona de la
  barbería con `utcToLocal(new Date(), timezone)` de
  `src/lib/time.ts` (o el `fechaHoy` que ya calculó el resumen);
  nunca uses la fecha del navegador. El componente solo trabaja con
  cadenas "YYYY-MM-DD" (conversión al mediodía UTC en
  `src/lib/pickers.ts`). `allowClear` muestra "Limpiar" para campos
  opcionales; con `name` emite un campo oculto para el `<form>`.
- `src/components/ui/time-picker.tsx`: `TimePicker` con Popover y
  rejilla de horas alineadas al paso de agenda (`pasoMin`, por defecto
  15; en agenda/cita manual usa el paso resuelto del barbero que
  calculó el servidor con `resolverParametrosBarbero`). Trabaja solo
  con "HH:mm". `src/lib/pickers.ts` (`generarHorasPorPaso`,
  `rangoFechas`, `esFechaEnRango`, `hoyEnZonaHoraria`) es la lógica
  pura testeada; reutilízala en vez de recalcular rangos en pantallas.
- `src/app/_components/confirm-dialog.tsx`: `ConfirmDialog` sobre
  `AlertDialog` de Radix, variantes `peligro`/`aviso`/`exito`/`info`
  con icono, botones de 44 px y estado de carga. `onConfirm` puede
  devolver `false` para quedarse abierto tras un error (el error se
  anuncia además con toast); `cerrarAlConfirmar={false}` cuando quien
  confirma ya cierra el estado (salida con cambios sin guardar).
  Úsalo para cancelar, archivar, eliminar, suspender, quitar logo,
  desligar y salir con cambios; no uses confirmaciones nativas.
- `src/app/_components/tarjeta-lealtad.tsx`: tarjeta visual de lealtad
  (`TarjetaLealtad`): degradado con el color elegido, rejilla de sellos
  (llenos con icono, vacíos con contorno punteado, el último con
  `sello-pop`), premio destacado al final, "X de N" y estado
  "¡Premio listo!". Logo o iniciales de la barbería y solo el nombre de
  pila del cliente. La comparten la vista previa del panel, la
  confirmación pública y `/tarjeta/[token]`.
- `src/app/_components/app-toaster.tsx`: Sonner con el tema oscuro,
  montado una sola vez dentro de `.panel-theme` en `PanelShell`,
  `AdminShell` y `PublicShell`. En móvil flota sobre la barra inferior
  y la barra de guardado (`mobileOffset` con
  `env(safe-area-inset-bottom) + 8rem`); en escritorio, abajo a la
  derecha sobre la barra de guardado. Úsalo para "guardado",
  "copiado" y errores de acciones, sin quitar los mensajes `role="alert"`
  de campo.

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

## Formularios con borrador y barra fija

- Para pantallas que editan datos existentes (Marca, Ajustes, Perfil y la
  edición de cada servicio) usa `FormularioConBarra` de
  `src/app/panel/_components/formulario-con-barra.tsx`. Recibe:
  - `valorInicial`: copia inicial del borrador.
  - `sonIguales(borrador, guardado)`: comparación pura por valor; devuelve
    `true` si no hay cambios.
  - `guardar(borrador, guardado)`: orquesta el guardado y devuelve
    `{ ok: true, valor }` o `{ ok: false, error, campo?, codigo? }`. Puede
    devolver `guardado`/`borrador` parciales si una parte ya se persistió.
  - `destinoRegreso`: ruta a la que navega `Regresar` (`/panel` en Marca).
  - `children`: render prop que recibe `borrador`, `setBorrador`, `hayCambios`,
    `guardando`, `error`, `campoError`, `codigoError`, `exito`,
    `guardarCambios`, `regresar` y `descartar`.
- El hook `useBorrador` y `BarraGuardado` se exportan por separado por si una
  pantalla necesita controlar el layout. La barra es fija: en móvil queda
  arriba de la navegación inferior y respeta `env(safe-area-inset-bottom)`; en
  escritorio queda al fondo a la derecha de la barra lateral. Sin cambios solo
  muestra `Regresar` a la izquierda; con cambios agrega `Guardar cambios` a la
  derecha con la animación `barra-accion` (desactivada con
  `prefers-reduced-motion`). Mientras guarda muestra `Guardando...` y
  deshabilita el botón. Deja espacio inferior en el contenido (`pb-24`).
- Provisiona `UnsavedChangesProvider` en `PanelShell` (ya incluido). `NavLink`
  consulta `useUnsavedChanges`: con cambios pendientes abre el diálogo en
  pantalla `¿Seguro que quieres regresar? Se perderán los cambios no
  guardados` con `Seguir editando` y `Descartar cambios`; el proveedor también
  intercepta el botón/gesto de regresar del navegador y `beforeunload`.
  Cualquier formulario que use `useBorrador` queda cubierto en barra lateral,
  barra inferior y `Más`; no uses `alert`/`confirm`.
- Las tarjetas van separadas y con aire: título de sección, descripción,
  contenido y `space-y-6` entre tarjetas; controles táctiles de al menos 44 px
  (`min-h-11`) y vista previa del logo cómoda (`size-28 sm:size-32`).
- Para agregar una pantalla nueva no reescribas la barra: define su borrador,
  su comparador puro y su función de guardado en `src/lib/`, y envuelve la
  interfaz con `FormularioConBarra`.
- Ajustes (`src/lib/ajustes-borrador.ts`) y Perfil
  (`src/lib/perfil-borrador.ts`) son pantallas completas con
  `FormularioConBarra` como Marca: un solo botón de guardado (el de la
  barra), toasts de éxito/error del propio `useBorrador` y confirmación de
  salida por `UnsavedChangesProvider`. Servicios es una lista: el alta
  conserva su formulario con botón propio; cada edición vive en
  `ServicioEditarDialog` (`src/app/panel/servicios/servicio-editar-dialog.tsx`)
  con `useBorrador` y `BarraGuardado variante="estatica"` (sin flotar) con
  `etiquetaRegresar="Cerrar"`; cerrar con cambios (X, Escape, clic fuera o
  "Cerrar") pide `ConfirmDialog` con los textos puros de
  `estadoConfirmacionSalida`. Los interruptores activar/desactivar y
  archivar quedan fuera del diálogo como acciones inmediatas.
- Los comparadores puros normalizan espacios en textos, el formato del
  teléfono en Ajustes y los números por valor (`normalizarNumeroBorrador`
  en `src/lib/borrador.ts`); el precio de un servicio se compara en
  centavos. Volver al valor guardado deja la pantalla sin cambios.
- `/panel/promociones` (solo dueño, en el grupo Tu negocio) abre con una
  fila de módulos como tarjetas ("Tarjeta de lealtad" con su estado y
  "Precios temporales" atenuada con "Próximamente", lista para sumar más).
  Apagada: un solo hero con icono de regalo con halo, título, tres pasos
  ("Sellan en cada corte", "Completan la meta", "Canjean su premio"),
  botón "Activar tarjeta" y la vista previa de la tarjeta **dentro** del
  hero con la etiqueta "Así la verán tus clientes", ligeramente inclinada
  como ejemplo. Encendida: encabezado de sección con el interruptor
  "Tarjeta activa" (apagar pide `ConfirmDialog` con el aviso "Tus datos
  se conservan" y solo surte efecto al guardar), vista previa en vivo
  arriba en móvil y sticky a la derecha en escritorio (`>=768px`, dos
  columnas), y el formulario en tarjetas separadas — Meta con chips
  grandes 5/8/10/15/Otro (con campo numérico 2–50 y ayuda), Premio con
  conmutador de dos opciones y campos según elección, Servicios que
  cuentan con "Todos"/"Seleccionados" y casillas con estilo propio
  (`role="checkbox"`), Apariencia con paleta en círculos (anillo en el
  elegido) e iconos en rejilla — todo con ayuda breve bajo cada campo y
  objetivos de 44px. En la agenda, el detalle de cita muestra el
  progreso del cliente y, si está listo, el botón "Tarjeta completa:
  canjear premio" con `ConfirmDialog`.
- `TarjetaLealtad` (20px de radio): degradado sutil del color elegido con
  brillo radial, sellos grandes con transición al llenarse (el último con
  `sello-pop`), sello final del premio destacado con borde de acento,
  barra de progreso fina, "X de N" en pastilla legible y variantes
  vacía / en progreso / completa ("¡Premio listo!" con destello
  discreto `premio-destello`). Todo respeta `prefers-reduced-motion`.
- La selección de archivos genera solo una vista previa local con
  `URL.createObjectURL` (revocada al cambiar o desmontar); la subida ocurre al
  guardar. No agregues botones de guardado por sección.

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
