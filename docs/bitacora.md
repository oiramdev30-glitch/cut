# Bitácora del proyecto

Registro cronológico de qué se hizo y cómo. Para el porqué de las decisiones, consultar `docs/decisiones.md`.

## Estado actual

### Qué funciona

- Página pública de reservas por barbería en `/[slug]`, rediseñada desde Stitch en cuatro pasos con resumen fijo, selección de servicio, barbero, fecha y hora, confirmación y token de cancelación.
- Página de cancelación por token en `/cancelar/[token]`.
- Autenticación con Supabase (login y logout). El registro público está cerrado: la cuenta solo se crea desde una invitación válida en `/invitacion/[token]`. Tras autenticar, el login hace upsert explícito en `usuarios`; si falla, muestra un error neutral y no redirige. Los errores de Supabase se registran solo con `code`, `status` y `message`, y el parámetro `next` no permite volver a `/login`.
- Alta de barberías solo desde `/admin`; un usuario autenticado sin membresía ve una pantalla neutral en `/panel`.
- Panel del dueño con CRUD de servicios, barberos, horarios y ajustes en `/panel/servicios`, `/panel/barberos`, `/panel/horarios` y `/panel/ajustes`.
- Marca de la barbería en `/panel/marca` (solo dueño): logo en Supabase Storage validado por bytes reales (PNG/JPG/WebP, máximo 2 MB, sin SVG), color de acento con paleta sugerida y validación de contraste sobre fondo oscuro, descripción de hasta 280 caracteres e Instagram validado. La página pública `/[slug]` y las de confirmación/cancelación muestran logo o iniciales, descripción, enlace de Instagram y el color de acento acotado a esa página con variables CSS `--brand*`. El formulario completo funciona como un solo borrador con barra fija (`FormularioConBarra`/`useBorrador`), confirmación de salida con cambios (`UnsavedChangesProvider` + `useUnsavedChanges`) y guardado unificado que sube el logo o lo quita antes de aplicar los campos.
- Avisos informativos en `/panel/avisos` (solo dueño): crear, editar, activar/desactivar y eliminar avisos con texto de 1 a 200 caracteres, tipo `info`/`importante` y rango opcional de fechas interpretado en la zona horaria de la barbería. En la página pública se muestran arriba de la reserva solo los activos y vigentes, con los `importante` primero y más destacados; no bloquean reservas.
- Tablas `avisos` y `barberia_modulos` (esta última estructura para módulos futuros, con `moduloActivo` puro y sin módulos nuevos activos), migración `0008_ancient_joseph.sql` con RLS sin políticas en ambas tablas y columnas de marca en `barberias`.
- Inicio del panel en `/panel`: resumen de citas de hoy, ingresos estimados, próxima cita, citas de la semana, primeros pasos y próximas citas. Las cifras del barbero se limitan a sus propias citas.
- Agenda del panel en `/panel/agenda`: vista día/semana, cita manual, cambio de estado, notas, reprogramación, cancelación por negocio y bloqueos. El barbero ve solo su propia agenda.
- Panel con tema oscuro "Navaja & Estilo": variables de color oscuras acotadas con `.panel-theme` (no dependen del sistema), tipografía Inter, iconos Lucide y acentos azul cobalto / rojo carmesí. El panel, `/admin` y las pantallas públicas de reserva, confirmación, cancelación, login e invitación comparten el tema y tokens; la raíz `/` conserva el tema base.
- Disponibilidad pública optimizada a 7 consultas por petición, incluyendo la opción "cualquier barbero": horarios, bloqueos y citas se cargan en lote para todos los barberos del servicio. La precarga del día siguiente es oportunista y las respuestas obsoletas se descartan.
- Invitaciones de barberos con su usuario: el dueño genera un enlace de un solo uso, el barbero lo acepta desde `/invitacion/[token]`, y puede desvincularse. Permisos centralizados en `src/server/permissions.ts`.
- Panel de administración de plataforma en `/admin`: dashboard con cifras agregadas (activas, pendientes, suspendidas, por vencer, vencidas, inactivas, citas del último mes y por semana), búsqueda por nombre/slug y filtros por estado y plan, alta de barberías en `/admin/nueva`, invitación del dueño con enlace de un solo uso, suspensión/reactivación y auditoría en línea de tiempo en `/admin/auditoria`. Cada barbería tiene detalle en `/admin/barberias/[id]` con plan, pago y vencimiento editables, métricas agregadas, invitación, notas internas y su auditoría. La suscripción se crea en la misma transacción que la barbería. Solo entra quien tiene registro en `admins_plataforma` (se otorga con `pnpm admin:crear <correo>`).
- Perfil del barbero en `/panel/perfil` para editar su nombre.
- Panel y `/admin` con cascarón persistente: `PanelGuard`/`AdminGuard` viven en el layout bajo `<Suspense>` con `await connection()`, resuelven la sesión una sola vez por petición con `cache()` de React y montan `PanelShell`/`AdminShell` alrededor del contenido. Las páginas solo renderizan su contenido y los `loading.tsx` muestran esqueletos con la forma de cada módulo; el cascarón no se repinta al navegar. Ninguna ruta lee `Date.now()`/`new Date()` fuera de un hijo async.
- Interfaz guiada por `docs/guia-visual.md`: navegación con estado activo optimista y barra fina de progreso, entrada escalonada, contadores, barras y diálogos animados con CSS (`motion` solo en `AnimatedNumber`), esqueletos con shimmer y estados vacíos con icono, mensaje y acción. Todo respeta `prefers-reduced-motion`.
- Componentes base propios: `Select` de Radix en `src/components/ui/select.tsx` (sin `<select>` en el código, 44 px, ítem activo resaltado), `DatePicker` con `react-day-picker` (español, semana desde lunes, hoja inferior en móvil) y `TimePicker` en rejilla por paso de agenda, ambos con "hoy" siempre en la zona de la barbería vía `src/lib/time.ts` y cadenas "YYYY-MM-DD"/"HH:mm" (`src/lib/pickers.ts`); `ConfirmDialog` sobre `AlertDialog` en todas las confirmaciones existentes y toasts Sonner (`AppToaster`) en panel, admin y pantallas públicas, elevados sobre la barra inferior y la de guardado en móvil.
- Guardado unificado también en `/panel/ajustes`, `/panel/perfil` y la edición de cada servicio en `/panel/servicios`: los tres corren como borrador con `FormularioConBarra`/`useBorrador` (comparadores puros en `src/lib/ajustes-borrador.ts`, `src/lib/perfil-borrador.ts` y `src/lib/servicio-borrador.ts`, con normalización de espacios, teléfono, números y precio en centavos), barra fija con "Guardar cambios" solo si hay diferencias reales, salida confirmada por `UnsavedChangesProvider` + `ConfirmDialog`, `beforeunload` y toasts del propio `useBorrador`. Servicios es lista: el alta conserva su formulario con botón propio y cada servicio se edita en `ServicioEditarDialog` (diálogo con `BarraGuardado` estática y confirmación al cerrar con cambios); activar/desactivar y archivar siguen inmediatos en la tarjeta.
- Módulo opcional de lealtad (apagado por defecto, sin backfill): configuración solo del dueño en `/panel/promociones` (grupo Tu negocio) con guardado unificado y vista previa en vivo (`TarjetaLealtad`); al completar una cita se inserta un sello idempotente si el servicio cuenta, revertir una cita con sello canjeado se rechaza, y el canje consume exactamente la meta en una transacción con bloqueo del cliente dejando la cita con el total premiado. El cliente ve su tarjeta solo con el enlace privado `/tarjeta/[token]` (hash en BD, nunca por teléfono) y en su confirmación de reserva; el servidor rechaza todo con el módulo apagado. Supabase sigue en la migración 0008: hay que pegar el SQL de la `0009_nervous_bastion.sql` (incluido en la entrada de esta fase).
- Navegación móvil del panel con drawer lateral agrupado (`PanelMobileDrawer` + `PanelNavSections`): botón ☰ en la cabecera, secciones Operación, Tu negocio y Cuenta definidas una sola vez en `panelNavGroups` (`src/lib/navigation.ts`) y compartidas con el sidebar de escritorio; visibilidad por rol con `esDueno(context)` de `permissions.ts`; enlace público con copiar; barra inferior con Inicio, Agenda, Servicios y Horarios para el dueño; el drawer respeta `UnsavedChangesProvider` y solo se cierra tras confirmar la salida. Los títulos de grupo son `<h3>` no interactivos (11 px, mayúsculas, `tracking-widest`, tono atenuado, sin icono), con `role="group"` y `aria-labelledby`, separados entre sí por `border-t` sutil.
- Motor puro de disponibilidad con pasos, buffer, antelación mínima, anticipación máxima, bloqueos y citas existentes.
- Creación de citas centralizada en `src/server/bookings/core.ts`, compartida por la reserva pública, la cita manual y el cálculo de `fin` de la reprogramación.
- Buffer de descanso y paso de agenda configurables por barbero (`barberos.buffer_min` y `barberos.paso_agenda_min`); si son nulos se usan los de la barbería.
- Aislamiento multi-tenant en consultas y acciones mediante `src/server/tenant.ts`.
- `DATABASE_URL` se valida con Zod + `new URL()` al conectar y al arrancar el runtime Node; los errores de conexión se enmascaran para no filtrar la cadena ni la contraseña.
- Pruebas de integración contra PostgreSQL en Docker, con base `cut_test` recreada en cada corrida.
- `README.md` orientado a reclutadores y visitantes del repo: qué es Cut, funcionalidades por rol, garantías técnicas (multi-tenant, anti-doble-reserva, motor puro, seguridad), stack, rutas, ejecución local con la demo `/demo`, verificación, estructura y limitaciones conocidas; sin URLs de demo ni capturas inventadas (no hay despliegue público enlazado todavía).

### Comandos para levantar el proyecto

```powershell
docker compose up -d
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Verificación antes de cerrar una tarea:

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

### Variables de entorno

Definir en `.env.local` (no se trackea y nunca debe imprimirse ni commitearse):

- `DATABASE_URL` (validada con Zod + `new URL()`; si es inválida falla con un mensaje que no incluye el valor)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, para subir/quitar logos desde `/panel/marca`; nunca con prefijo `NEXT_PUBLIC_`, nunca se expone al cliente y se valida de forma perezosa en `src/server/storage.ts`)

Los scripts de conexión usan `sanitizeConnectionError` para imprimir `error.cause?.code` y un mensaje con cualquier `postgres://`/`postgresql://...` reemplazado por `postgresql://***`.

### Pendientes conocidos

- Callback de confirmación de correo si se activa esa opción en Supabase.
- Reemplazar el rate limiting en memoria por una solución distribuida antes de producción.
- Recordatorios automáticos de WhatsApp vía n8n, después de tener clientes reales. La columna `citas.recordatorio_enviado_at` se conserva para ese flujo y el botón manual "Escribir por WhatsApp" sigue disponible.
- Las invitaciones se comparten por enlace; no hay envío automático por correo ni WhatsApp, ni limpieza programada de invitaciones expiradas.
- El registro público y `/panel/nueva` se retiraron; el alta de barberías y el registro de cuentas solo ocurren desde `/admin` y su enlace de invitación.
- Cobertura de aislamiento multi-tenant: ya cubre las mutaciones principales; mantenerla al agregar nuevas acciones. Las pruebas de permisos viven en `tests/permissions.test.ts` y la concurrencia de invitaciones en `tests/invitaciones-concurrencia.test.ts`.
- El esquema de Supabase ya se validó contra el proyecto real: 14 tablas, 108 columnas, 30 constraints, 39 índices, 9 FKs, 14 tablas con RLS, 0 políticas, `citas_sin_traslape`, `btree_gist` en `public` y 3 enums. La única diferencia es semántica/textual en el `WHERE` de la constraint por la versión de PostgreSQL.
- `.env.local` apunta a la base de Supabase por el pooler y a su proyecto de Auth; el ref de `NEXT_PUBLIC_SUPABASE_URL`, la anon key y `DATABASE_URL` coinciden. Las pruebas siguen usando PostgreSQL local (`localhost:5433/cut_test`). No usar `pnpm db:seed` en Supabase.
- Las pruebas usan `TEST_DATABASE_URL` si existe; si no, `localhost:5433/cut_test`. La guarda en `tests/helpers/test-database-url.ts` se niega a correr si el host no es local o la base no termina en `_test`, para que `TRUNCATE` nunca toque Supabase.
- `pnpm db:seed` se niega a correr si `DATABASE_URL` no es local. El seed demo solo sirve para Docker.
- El SQL es fiel al esquema actual y no incluye todavía el hardening de FKs, checks y `NOT NULL` detectado en la auditoría.
- `pnpm db:migrate` usa `MIGRATE_DATABASE_URL` (por defecto `localhost:5433/cut`) y se niega a correr si el host no es local. Supabase se actualiza pegando SQL a mano; **Supabase está en la migración 0007** hasta que el usuario pegue el SQL de `0008_ancient_joseph.sql` (incluido abajo). Para una migración nueva: `pnpm db:generate`, revisar el SQL generado y pegarlo en el SQL Editor de Supabase.
- La subida de logos en `/panel/marca` requiere `SUPABASE_SERVICE_ROLE_KEY` en `.env.local` y el bucket público `logos` de Supabase Storage. Si falta la variable o falla Storage, la acción devuelve `ALMACENAMIENTO_ERROR` sin mensajes con detalles internos. El límite del Server Action es de 3 MB (`next.config.ts`) y el logo se valida en servidor hasta 2 MB.
- La página de detalle `/admin/barberias/[id]` calcula `ultimaActividad` con la última cita (`citas.inicio`) o la última membresía (`membresias.updated_at`); no existe un registro de sesiones, así que una barbería sin citas ni membresías aparece como "sin actividad registrada".

---

## Prompt 0 - Cimientos y base de datos

**Fecha:** 2026-12-04

**Qué se pidió:** Crear los cimientos del proyecto: Next.js, Tailwind, esquema de base de datos, migraciones, utilidades compartidas y pruebas de integridad. Dejar lista la base multi-tenant para los siguientes prompts.

**Qué se hizo y cómo:**

- Scaffold inicial con Next.js 16.5.0, React 19, TypeScript, Tailwind v4 y componentes shadcn/ui (`button`).
- Esquema Drizzle con 11 tablas en `src/db/schema/`: `barberias`, `usuarios`, `membresias`, `barberos`, `servicios`, `barbero_servicios`, `horarios_trabajo`, `bloqueos`, `clientes`, `citas` y `cita_servicios`.
- Migraciones en `src/db/migrations/`:
  - `0000_flippant_masked_marvel.sql`: creación de tablas.
  - `0001_anti_doble_reserva.sql`: extensión `btree_gist`, constraint `citas_sin_traslape` y RLS en las 11 tablas.
  - `0002_misty_rick_jones.sql`: unicidad de teléfono por barbería.
  - `0003_pale_blazing_skull.sql`: auditoría de uniques, checks, PK compuesta, índices y FKs compuestas de tenant.
- Utilidades: `src/lib/phone.ts` para normalizar WhatsApp mexicano y `src/lib/time.ts` con `date-fns-tz` para conversiones local/UTC.
- `src/server/tenant.ts` con `tenantFilter` como filtro base de aislamiento.
- Docker Compose con PostgreSQL 16 en el puerto 5433 y base de pruebas `cut_test`.
- Pruebas de integración de constraints, concurrencia, FKs multi-tenant y conversión de zona horaria.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 0 (Cimientos)`. Las fechas usan `timestamptz`; la conversión de zona horaria pasa solo por `src/lib/time.ts`; la constraint de exclusión es la garantía final contra doble reserva.

**Pruebas:** 2 archivos, 37 pruebas passing (13 de teléfono, 9 de zona horaria y 15 de integración).

**Commit(s):** `bc1a087` (estructura inicial), `78a701e` (esquema, migraciones y pruebas).

**Pendientes o deuda:** todavía sin autenticación, panel, página pública ni motor de disponibilidad.

---

## Prompt 1 - Motor de disponibilidad

**Fecha:** 2026-12-04

**Qué se pidió:** Implementar el cálculo puro de horarios disponibles para uno o varios barberos, con pasos de agenda, buffer, antelación, anticipación máxima, bloqueos y citas existentes. Sin acceso a base de datos ni reloj.

**Qué se hizo y cómo:**

- `src/lib/availability/availability.ts`: `getAvailableSlots` calcula inicios de slot con intervalos semiabiertos `[inicio, fin)`.
- `src/lib/availability/any-barber.ts`: `getAvailableSlotsForBarbers` une slots por instante y `pickBarber` elige al barbero con menor carga respetando el orden.
- `src/lib/availability/types.ts` e `index.ts`: contrato tipado del motor.
- Reglas implementadas: fecha pasada devuelve `[]`; sin horarios devuelve `[]`; servicio debe caber en el intervalo; el buffer se aplica al slot candidato; se excluyen bloqueos y citas; `now` es inyectable.
- Limpieza: se dejó de trackear `.env.local` y se ajustó `.gitignore` para ignorar `.env*` salvo `.env.example`.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 1 - Motor de disponibilidad`. El buffer se aplica al slot candidato porque el `end` de las citas existentes ya lo incluye.

**Pruebas:** 21 pruebas nuevas; total del proyecto 58 passing. Cubren día normal, descansos, bloqueos, citas, bordes, buffer, servicio largo, mínimo de antelación, anticipación máxima, México, DST de Nueva York, validación, inmutabilidad, “cualquier barbero” y propiedad aleatoria con semilla fija.

**Commit(s):** `c6b6eaa` (motor), `3a8448d` (dejar de trackear `.env.local`).

**Pendientes o deuda:** el motor todavía no está conectado a consultas ni pantallas.

---

## Prompt 2 - Capa de servidor

**Fecha:** 2026-12-04

**Qué se pidió:** Construir la capa de servidor: consultas por tenant, cálculo de disponibilidad desde base de datos, creación de reservas, cancelación por token y por negocio, tokens, seed y pruebas de integración.

**Qué se hizo y cómo:**

- `src/server/db.ts`: tipo `Database` y `getDatabase()` lazy con `postgres-js` y Drizzle.
- `src/server/queries/`: `barberias.ts`, `catalog.ts`, `day.ts` y `availability.ts`.
- `src/server/actions/`: `booking.ts` con `createBooking`, `cancel.ts` con cancelación por token/negocio, `tokens.ts` con token aleatorio y hash SHA-256, y `types.ts` con errores discriminados.
- `scripts/seed.ts`: seed idempotente de una barbería demo.
- `tests/helpers/server-fixtures.ts`: barberías A/B, barberos, servicios, overrides y horarios.
- `tests/server.test.ts`: integración de consultas, disponibilidad, reservas, límites, tokens, concurrencia y cancelación.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 2 - Capa de servidor`. Todas las consultas de negocio reciben `barberiaId` y filtran con `tenantFilter`; el token se guarda solo como hash.

**Pruebas:** 27 pruebas nuevas; total del proyecto 85 passing.

**Commit(s):** `e6a7031`.

**Pendientes o deuda:** sin autenticación, panel ni pantallas públicas.

---

## Prompt 3 - Página pública de reservas y cancelación

**Fecha:** 2026-12-04

**Qué se pidió:** Implementar la página pública `/[slug]`, el flujo de reserva, la confirmación con token y la cancelación por token. Incluir protección anti-abuso y componentes UI.

**Qué se hizo y cómo:**

- `src/app/(public)/[slug]/page.tsx`: resuelve la barbería por slug y carga servicios y barberos.
- `src/app/(public)/[slug]/booking-flow.tsx`: flujo cliente por pasos (servicio, barbero, fecha, hora, datos y confirmación).
- `src/app/(public)/[slug]/cita/confirmada/page.tsx`: confirmación con cookie `httpOnly` del token.
- `src/app/cancelar/[token]/page.tsx` y `cancel-form.tsx`: cancelación en dos pasos.
- Utilidades: `booking-dates.ts`, `booking-errors.ts`, `booking-types.ts`, `format.ts`, `honeypot.ts`, `rate-limit.ts`, `whatsapp.ts` y `cita-status.ts`.
- Componentes UI adicionales: `card`, `input` y `label`.
- Rate limiting en memoria y honeypot para reservas.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 3 - Página pública de reservas y cancelación`. El token viaja en cookie `httpOnly`; `/cancelar/[token]` es la única búsqueda global por token y el resto filtra por tenant.

**Pruebas:** 21 pruebas nuevas; total del proyecto 106 passing. Cubren formato MXN, tira de fechas, honeypot, WhatsApp, rate limit, estados de cita y consultas por token con aislamiento.

**Commit(s):** `342e5fe` (componentes y consultas), `6937c65` (flujo completo).

**Pendientes o deuda:** rate limiting en memoria no sirve para múltiples instancias; no hay autenticación ni panel.

---

## Prompt 4 - Autenticación y alta de barbería

**Fecha:** 2026-12-04

**Qué se pidió:** Agregar autenticación con Supabase, sesión de servidor, protección de `/panel`, registro, login, logout y creación de barbería con membresía de dueño.

**Qué se hizo y cómo:**

- `src/lib/supabase/`: cliente de navegador, cliente de servidor y refresco de sesión en proxy.
- `src/proxy.ts`: protección de `/panel/:path*`; Next 16 usa “proxy” en lugar de middleware.
- `src/server/session.ts`: `getSessionUser`, `getMembresia` y `getSessionContext`, con `barberiaId` y `rol` resueltos en servidor.
- `src/app/login`, `src/app/registro` y `src/app/panel/actions.ts`: login, registro y logout con Server Actions.
- `src/app/panel/nueva`: formulario de alta de barbería.
- `src/server/actions/barberia.ts`: `crearBarberia` transaccional con barbería, membresía `dueno` y primer barbero.
- `src/lib/slug.ts`: normalización, límites y lista de slugs reservados.
- `src/config/env.ts` e `src/instrumentation.ts`: validación temprana de variables públicas de Supabase.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 4 - Autenticación y alta de barbería`. La sesión se valida con `getUser()`; el tenant sale de la membresía; un usuario solo puede tener una barbería; el slug duplicado se captura como `SLUG_EN_USO`.

**Pruebas:** 29 pruebas nuevas; total del proyecto 135 passing. Cubren slug, alta transaccional, concurrencia de slug, segunda barbería, teléfono, usuario inexistente, sesión, roles y aislamiento.

**Commit(s):** `2f62d45`.

**Pendientes o deuda:** no hay callback de confirmación de correo; el panel todavía no tiene CRUD.

---

## Prompt 5 - CRUD del panel del dueño

**Fecha:** 2026-12-04 (cierre 2026-12-07)

**Qué se pidió:** Implementar el CRUD del panel del dueño: servicios, barberos, horarios y ajustes, con reglas de autorización, aislamiento multi-tenant, dinero en centavos y pruebas de integración. Después, cerrar la auditoría con pruebas faltantes y bitácora.

**Qué se hizo y cómo:**

- Shell y protección: `src/app/panel/_components/panel-shell.tsx`, `src/app/panel/_lib/require-panel.ts` y `src/server/panel-context.ts`.
- Servicios: páginas y formularios en `src/app/panel/servicios/`; lógica en `src/server/actions/servicios.ts`; dinero en `src/lib/money.ts`.
- Barberos: páginas, formularios y asignación de servicios en `src/app/panel/barberos/`; lógica en `src/server/actions/barberos.ts`, incluyendo `TIENE_CITAS_FUTURAS`, `ULTIMO_BARBERO` y overrides.
- Horarios: página semanal y editor en `src/app/panel/horarios/`; lógica en `src/server/actions/horarios.ts` y validación en `src/lib/schedule.ts`.
- Ajustes: formulario y acción en `src/app/panel/ajustes/`; lógica en `src/server/actions/ajustes.ts`.
- Consultas del panel en `src/server/queries/panel.ts`.
- Cierre de auditoría: se agregaron aserciones de aislamiento para `alternarServicioActivo`, `restaurarServicio`, `alternarBarberoActivo` y `restaurarBarbero`; se agregó una prueba directa de que `listBarberos` excluye barberos desactivados; se agregó una prueba de destino ajeno al guardar horarios.
- Se eliminó el código muerto `copiarHorariosAction` y `copiarHorariosDesdeBarbero` después de confirmar con `git grep` que solo lo usaban su propia acción y sus pruebas. La copia desde otro barbero sigue funcionando en el cliente con `horariosPorBarbero` y se persiste con `reemplazarHorarios`.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 5 - CRUD del panel del dueño`. Toda escritura exige rol `dueno`; el tenant y el rol salen de `getSessionContext()`; los recursos ajenos devuelven `NO_ENCONTRADO`; los horarios se reemplazan en transacción y las citas fuera del nuevo horario solo se reportan.

**Pruebas:** tras el cierre, 14 archivos y 179 pruebas passing. El CRUD aportó cobertura de servicios, barberos, horarios, ajustes, montos, validación de horarios, snapshots de citas, disponibilidad inmediata y aislamiento.

**Commit(s):** `1fe021c` (CRUD del panel), `46e5581` (cierre de pruebas y eliminación de código muerto).

**Pendientes o deuda:** agenda, bloqueos y cancelación por negocio; callback de confirmación de correo; rate limiting distribuido; mantener las pruebas de aislamiento al agregar nuevas mutaciones.

---

## Prompt 6 - Agenda del panel

**Fecha:** 2026-12-07

**Qué se pidió:** Implementar la agenda del panel: vista de citas por día y semana, cita manual, cancelación por negocio, cambio de estado, edición de notas, reprogramación y bloqueos, con aislamiento multi-tenant, pruebas de integración y documentación.

**Qué se hizo y cómo:**

- Se extrajo la creación transaccional de citas a `src/server/actions/cita-record.ts` (`createCitaRecord`) y la detección de traslapes a `src/server/actions/db-errors.ts` (`isSlotTakenError`). `createBooking` ahora reutiliza ambos.
- `src/lib/agenda.ts`: helpers puros de semana (`mondayOfWeek`, `weekDates`), formato de fechas, etiqueta de origen y variante de badge por estado.
- `src/server/queries/agenda.ts`: `getAgendaDia`, `getAgendaSemana`, `listBloqueosProximos` y `listCitasAfectadas`. Las citas se devuelven ordenadas por inicio; los bloqueos globales (`barbero_id IS NULL`) se incluyen al filtrar por barbero.
- `src/server/actions/agenda.ts`: `crearCitaManual`, `marcarEstadoCita`, `editarNotasCita`, `reprogramarCita`, `crearBloqueo`, `eliminarBloqueo` y `cancelarCitaPanel`. Todas las escrituras pasan por `requireDueno`; todo id se filtra por `id` y `barberiaId`.
- UI: `/panel/agenda` con vista día/semana, filtros por fecha y barbero, tarjetas de cita en `cita-detalle.tsx`, formulario manual `cita-manual-form.tsx`, diálogos `nueva-cita-dialog.tsx` y `bloqueo-dialog.tsx`, formulario `bloqueo-form.tsx` y lista `bloqueo-lista.tsx`.
- Componentes shadcn-style agregados: `dialog`, `select` nativo estilizado, `textarea` y `badge`.
- `/panel` ahora redirige a `/panel/agenda` conservando `?creada=<slug>`; la agenda muestra el aviso de barbería creada y los primeros pasos pendientes.
- `PanelShell` habilita Agenda en la navegación y `cita-status.ts` agrega la etiqueta "No asistió".
- Se agregó `export const instant = false` en `/panel` y `/panel/agenda` para que Next 16 (Cache Components) permita el render por request con sesión y `searchParams`.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 6 - Agenda del panel`. La cita manual no aplica límite de citas, antelación, horario laboral ni bloqueos; solo respeta la constraint `citas_sin_traslape` y reporta `fueraDeHorario`. Reprogramar conserva la duración original y solo aplica a citas `confirmada`. Los bloqueos son de borrado físico y solo reportan citas `confirmada` afectadas.

**Pruebas:** `tests/panel-agenda.test.ts` con 22 pruebas nuevas. Total del proyecto: 15 archivos y **201 pruebas passing**. Cubren consultas día/semana, bloqueos próximos, aislamiento, cita manual, límites de estado, notas, reprogramación, bloqueos, cancelación y permisos.

**Commit(s):** `decf174` (agenda del panel).

**Pendientes o deuda:** las notificaciones por WhatsApp al crear/reprogramar/cancelar siguen siendo manuales; no hay reprogramación desde la página pública; mantener las pruebas de aislamiento al agregar nuevas acciones.

---

## Corrección previa al Prompt 6.5 - Unificación de creación de citas

**Fecha:** 2026-12-07

**Qué se pidió:** Auditar qué módulos insertan citas, snapshots y clientes, unificar la lógica compartida entre reserva web y cita manual, y completar pruebas de agenda (medianoche local, concurrencia y equivalencia de `fin`).

**Qué se hizo y cómo:**

- Auditoría: `git grep -n "insert(citas)\|insert(citaServicios)\|insert(clientes)" -- src/server` mostró únicamente `src/server/actions/cita-record.ts`; el snapshot se inserta con `insert(cita_servicios)`. Ningún otro archivo insertaba citas, clientes ni snapshots. `createBooking` y `crearCitaManual` ya llamaban a `createCitaRecord`, pero duplicaban el cálculo de `fin` (duración + buffer) y el manejo del error de traslape.
- Nuevo `src/server/bookings/core.ts` (TypeScript puro de servidor) con `createBookingRecord` y `calcularFin`: upsert de cliente por teléfono, `fin = inicio + duración + buffer`, total desde el precio efectivo, inserción de cita y snapshot en `cita_servicios`, y traducción de `23P01`/`citas_sin_traslape` a `SLOT_TOMADO`. También concentra `isSlotTakenError`.
- `createBooking` conserva fuera del núcleo la validación de slot, el token y el límite de 3 citas. `crearCitaManual` conserva la validación de rol/tenant, el aviso `fueraDeHorario` y no genera token. `reprogramarCita` usa `calcularFin` conservando la duración original.
- Se eliminaron `src/server/actions/cita-record.ts` y `src/server/actions/db-errors.ts` al quedar sin uso.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Corrección previa al 6.5 - Creación de citas`. El núcleo no recibe token, límite ni horario; cada flujo aplica sus reglas propias antes o después.

**Pruebas:** 4 pruebas nuevas en `tests/panel-agenda.test.ts`: cita 23:30 local (05:30 UTC del día siguiente) en el día local correcto y no en el siguiente; cita que cruza medianoche en ambos días; 3 `crearCitaManual` simultáneas = 1 `ok` y 2 `SLOT_TOMADO`; misma `fin` entre reserva web y manual del mismo servicio y barbero. Total: 15 archivos y **205 pruebas passing** (las 201 previas siguen pasando).

**Commit(s):** `f780f0b`.

**Pendientes o deuda:** mantener el núcleo como único punto de inserción de citas y snapshots al agregar flujos nuevos.

---

## Prompt 6.5 - Buffer y paso de agenda por barbero + decisión sobre WhatsApp

**Fecha:** 2026-12-07

**Qué se pidió:** Cancelar por ahora los recordatorios de WhatsApp (se automatizarán después con n8n) sin quitar la columna `recordatorio_enviado_at` ni el botón manual, y permitir buffer y paso de agenda por barbero con migración, resolución compartida, panel, validación de horarios y pruebas.

**Qué se hizo y cómo:**

- Producto: los recordatorios automáticos quedan cancelados; no se agregó envío de mensajes, cron ni integración con Meta. Se conservan `citas.recordatorio_enviado_at` y los botones manuales "Escribir por WhatsApp" de confirmación y agenda.
- Esquema: `barberos.buffer_min` (nullable, 0–60) y `barberos.paso_agenda_min` (nullable, 15 o 30) con checks `barberos_buffer_min_rango` y `barberos_paso_agenda_min_valor`. Migración `0004_tidy_marten_broadcloak.sql` generada con `drizzle-kit` y aplicada en `cut` y `cut_test`.
- `src/lib/availability/parameters.ts`: `resolverParametrosBarbero(barberia, barbero)` devuelve `{ bufferMin, pasoMin }` usando el valor del barbero si existe y, si es nulo, el de la barbería.
- Uso del resolver: `getAvailability` (incluido `"any"`, cada barbero con sus parámetros), `createBooking`, `crearCitaManual` y `reprogramarCita`. El `fin` se recalcula en servidor con el buffer del barbero; en reprogramación se suman las duraciones del snapshot y se agrega el buffer del barbero destino.
- Panel: campos opcionales "Descanso entre cortes (min)" y "Paso de agenda (min)" con opción "Usar el de la barbería". Validación Zod con errores `BUFFER_INVALIDO` y `PASO_INVALIDO`; se mantiene el filtro por tenant y el rol `dueno`.
- Horarios: la alineación usa el paso resuelto del barbero. Al actualizar el paso, `actualizarBarbero` reporta `horariosDesalineados` sin borrar horarios; la UI muestra el aviso.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 6.5 - Buffer y paso por barbero + decisión sobre WhatsApp`.

**Pruebas:** 13 pruebas nuevas (11 en `tests/barbero-parametros.test.ts` y 2 en `tests/panel-horarios.test.ts`). Cubren buffers distintos con citas existentes, `"any"`, `fin` de reserva/manual/reprogramación, citas existentes intactas, fallback a la barbería, rangos inválidos, aislamiento, permisos y horarios desalineados. Total: 16 archivos y **218 pruebas passing** (las 205 previas siguen pasando).

**Commit(s):** `d40771a`.

**Pendientes o deuda:** recordatorios vía n8n cuando haya clientes reales; el aviso de horarios desalineados se reporta al cambiar el paso del barbero, no al cambiar el paso de la barbería en Ajustes.

---

## Prompt 7 - Invitaciones de barberos y permisos

**Fecha:** 2026-12-07

**Qué se pidió:** Permitir que el dueño invite a cada barbero a usar el panel con su propio usuario, aceptar la invitación desde un enlace, desvincular usuarios y aplicar permisos por rol sin romper el aislamiento multi-tenant.

**Qué se hizo y cómo:**

- Esquema: tabla `invitaciones` (`barberia_id`, `barbero_id`, `email`, `token_hash`, `expira_at`, `usada_at`, `revocada_at`, `creada_por`) con índices por tenant/barbero, token único, FKs compuestas a `barberos(id, barberia_id)` y RLS. Migración `0005_friendly_triathlon.sql`, aplicada a `cut` y recreada en `cut_test`.
- `src/server/permissions.ts`: fuente única de autorización con `puede`, `codigoDenegado` y `esBarbero`. El dueño puede todo dentro de su barbería; el barbero solo su agenda, horarios, bloqueos propios y perfil. Los recursos ajenos se ocultan con `NO_ENCONTRADO`.
- `SessionContext` ahora incluye `barberoId`, resuelto en el servidor con `getBarberoIdForUsuario`; nunca se recibe del cliente.
- `src/server/actions/invitaciones.ts`: `crearInvitacion` (dueño, token de 32 bytes, solo hash, 7 días de vigencia), `revocarInvitacion`, `aceptarInvitacion` (transacción con bloqueos `FOR UPDATE`, valida expiración/uso/revocación, evita usuario con barbería y barbero ya vinculado) y `desligarBarbero` (borra la membresía `rol = 1` y limpia `barberos.usuario_id`). Consultas en `src/server/queries/invitaciones.ts`.
- Acciones de agenda, horarios, servicios, ajustes y perfil migradas de `requireDueno` a `puede`. El barbero puede crear/cancelar sus citas, reprogramarlas dentro de su horario y editar sus propios horarios.
- UI del panel: `/panel/barberos` permite crear/copiar el enlace de invitación, revocarla, ver invitaciones pendientes y desvincular usuarios. Nueva ruta pública `/invitacion/[token]` que pide iniciar sesión o registrarse (`next` seguro) y acepta la invitación. Nueva `/panel/perfil` para que el barbero edite su nombre.
- `PanelShell` filtra la navegación por rol; la agenda y los horarios quedan acotados al barbero autenticado, sin exponer barberos ni bloqueos ajenos.
- `/registro` ahora respeta `next` para volver a la invitación después de crear la cuenta.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 7 - Invitaciones y permisos`.

**Pruebas:** 2 archivos nuevos: `tests/permissions.test.ts` (8 pruebas) y `tests/panel-invitaciones.test.ts` (18 pruebas). Se actualizaron las pruebas de agenda y horarios para reflejar que el barbero sí puede operar sobre su propio recurso. Total del proyecto: 18 archivos y **244 pruebas passing**.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` sin errores. `/invitacion/[token]` y `/panel/perfil` aparecen en el build; `/panel/agenda` sigue dinámica.

**Commit(s):** `2e61d06`.

**Pendientes o deuda:** no hay envío automático de la invitación por correo ni WhatsApp (se comparte el enlace); no hay expiración programada ni limpieza de invitaciones viejas; mantener las pruebas de permisos al agregar acciones nuevas.

---

## Prompt 7.5 - Administración de plataforma

**Fecha:** 2026-12-07

**Qué se pidió:** Terminar el panel de administración de la plataforma para dar de alta barberías sin registro público, generar y revocar el enlace del dueño, suspender/reactivar barberías y dejar auditoría de cada acción.

**Qué se hizo y cómo:**

- Esquema: tablas `admins_plataforma` (un usuario por admin, FK a `usuarios`) y `auditoria` (`admin_id`, `accion`, `barberia_id`, `detalle` JSONB y fecha) con índices, FKs y RLS. Se agregó `rol` al enum de `invitaciones` (`dueno`/`barbero`, default `barbero`) con la migración `0006_absent_the_phantom.sql`, aplicada a `cut` y recreada en `cut_test`.
- `src/server/admin.ts`: `esAdminPlataforma`, `getAdminContext` y `registrarAuditoria`. El contexto de admin se valida siempre contra la base; nunca por parámetro del cliente.
- `src/server/actions/admin.ts`: `crearBarberiaAdmin` (barbería + barbero inicial + invitación de dueño en una transacción), `generarInvitacionDueno` (revoca la anterior y crea una nueva), `revocarInvitacionDueno` y `cambiarEstadoBarberia` (suspender/reactivar). Todas escriben en `auditoria`.
- `aceptarInvitacion` respeta el rol de la invitación: `dueno` crea membresía `rol = 0` y `barbero` mantiene `rol = 1`; el barbero inicial queda vinculado en ambos casos.
- `src/server/queries/admin.ts`: `listBarberiasAdmin` (estado pendiente/activa/suspendida, barberos activos, citas de los últimos 30 días e invitación pendiente) y `listAuditoriaAdmin` (últimos movimientos con correo del admin y nombre de la barbería).
- UI `/admin`: guard en `src/app/admin/_lib/require-admin.ts` (sin sesión a `/login?next=/admin`, autenticado sin registro de admin a `/panel`), `AdminShell`, formulario de alta con enlace del dueño, tarjetas por barbería con generar/revocar invitación, suspender/reactivar y enlace a la página pública, y lista de auditoría.
- `scripts/admin-crear.ts` (`pnpm admin:crear <correo>`) registra como admin a un usuario ya existente en `usuarios`; es idempotente.
- `src/proxy.ts` protege también `/admin/:path*` con el refresco de sesión.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 7.5 - Administración de plataforma`.

**Pruebas:** `tests/admin.test.ts` con 17 pruebas: detección de admin, alta transaccional, hash del token, slugs reservados/en uso, teléfono, generación y regeneración de invitación del dueño, revocación, suspensión/reactivación, listado con conteos y estados, auditoría y aceptación de la invitación de dueño (`rol = 0`). Total del proyecto: 19 archivos y **261 pruebas passing**.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` sin errores. `/admin` aparece en el build como ruta parcialmente prerenderizada.

**Commit(s):** `5839a53`.

**Pendientes o deuda:** no hay UI para consultar la auditoría con filtros ni para borrar admins; el alta de administradores sigue siendo por CLI; el registro público `/panel/nueva` no se retiró.

---

## Corrección - Cache Components y `Date.now()` en `/admin`

**Fecha:** 2026-12-07

**Qué se pidió:** Corregir el error "Blocking Route: Next.js encountered the unstable value Date.now() while prerendering" al abrir `/admin` en `pnpm dev`, sin desactivar Cache Components ni usar `export const dynamic`. El guard de admin y toda lectura de sesión, cookies, headers o fecha deben ocurrir en un componente async envuelto en `<Suspense>`, y el cascarón de la página no debe leer nada dinámico.

**Qué se hizo y cómo:**

- Nuevo `src/app/admin/layout.tsx`: cascarón estático con `<Suspense>` y un fallback simple. El guard vive en `src/app/admin/_lib/admin-guard.tsx`, un componente async hijo.
- `src/app/admin/_lib/require-admin.ts`: `await connection()` antes de leer la sesión con `getSessionUser()` y `getAdminContext()`. Un usuario autenticado sin registro en `admins_plataforma` ahora recibe `notFound()` (404); sin sesión sigue redirigiendo a `/login?next=/admin`.
- `src/app/admin/page.tsx`: se quitó `export const instant = false`; la lectura dinámica queda dentro del Suspense del layout y del Suspense de la página.
- Mismo patrón en `/invitacion/[token]`: `params`, `getInvitacionPorToken` (que usa `new Date()`) y `getSessionUser()` se movieron a un componente async dentro de `<Suspense>` con `await connection()`. Se quitó `instant = false`.
- `/panel/nueva`: `NuevaBarberiaContent` ahora hace `await connection()` antes de `getSessionUser()`.
- `next-env.d.ts` se restauró: el cambio a `.next/dev` es un artefacto de `next dev` y no se commitea.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Corrección - Cache Components y Date.now()`. `connection()` marca el punto de lectura dinámica; `instant = false` por sí solo no evita el error de prerender de `Date.now()`/`new Date()` (documentado por Next 16.5).

**Pruebas:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (19 archivos, 261 pruebas) y `pnpm build` sin errores. En `pnpm dev`, `/admin`, `/panel`, `/login`, `/registro` y `/invitacion/abc` respondieron sin el error de `Date.now()` ni en la terminal ni en `.next/dev/logs/next-development.log`. El build deja `/admin`, `/invitacion/[token]` y `/panel/nueva` como rutas parcialmente prerenderizadas. `/admin` sin sesión redirige a `/login?next=/admin`; la redirección se registra como `NEXT_REDIRECT`, no como error de prerender.

**Commit(s):** `c9ed17b`.

**Pendientes o deuda:** el render autenticado de `/admin` con la cuenta admin real no se pudo ejercitar desde el CLI (no hay credenciales/sesión disponibles); la verificación fue con build y peticiones HTTP sin sesión. `/panel/agenda` sigue con `instant = false` y lectura directa de sesión/fecha; si reproduce el mismo error con sesión, aplicar el patrón de `connection()`.

---

## Corrección del 7.5 - Acceso por invitación, cierre de `/panel/nueva` y pruebas faltantes

**Fecha:** 2026-12-07

**Qué se pidió:** Cerrar el registro público, eliminar `/panel/nueva`, hacer que `/admin` responda 404 sin sesión o sin ser admin, agregar pruebas de concurrencia/suspensión/registro y centralizar las comprobaciones de rol.

**Qué se hizo y cómo:**

- `signUp` quedó solo en `src/app/invitacion/[token]/actions.ts`. La acción `registrarInvitacionAction` valida el token contra la base antes de crear la cuenta; sin token válido no llama a Supabase. `/registro` ahora solo muestra "El acceso es por invitación" y se eliminó su acción/formulario.
- Se eliminó `/panel/nueva` con su server action y la función pura `crearBarberia`; el alta sigue en `/admin`. `requirePanel` ya no redirige a esa ruta: sin sesión va a `/login?next=/panel`, un admin de plataforma va a `/admin`, y un usuario con sesión sin membresía ve la pantalla neutral en `/panel`.
- `requireAdmin` ejecuta `notFound()` tanto sin sesión como sin registro en `admins_plataforma`; ya no redirige.
- `crearCitaManual` rechaza barberías suspendidas con `NO_ENCONTRADO`; la reserva pública ya devolvía `BARBERIA_NO_ENCONTRADA` vía `getBarberiaBySlug`. Ambas funcionan al reactivar.
- `permissions.ts` ganó `esDueno`; `requirePanel`, `panel-context`, agenda y horarios lo usan. `PanelShell` recibe `esDueno: boolean` y ya no compara roles. Los mapeos numéricos de persistencia se conservan.
- Se agregó alias `@` en `vitest.config.mts` para probar guards y acciones de rutas.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Corrección 7.5 - Registro por invitación y cierre de /panel/nueva`.

**Pruebas:** 22 archivos y **267 pruebas passing**. Nuevas: `tests/admin-guard.test.ts` (3), `tests/panel-guard.test.ts` (3), `tests/registro-invitacion.test.ts` (3), `tests/slug.test.ts` (14), concurrencia de token de dueño en `tests/admin.test.ts`, suspensión en `tests/server.test.ts` y `tests/panel-agenda.test.ts`, y `esDueno` en `tests/permissions.test.ts`. Se eliminó `tests/barberia.test.ts` junto con la función retirada.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test --run` (22 archivos, 267 pruebas) y `pnpm build` sin errores. El build ya no incluye `/panel/nueva` y deja `/panel` y `/registro` entre las rutas parcialmente prerenderizadas/estáticas. `git grep -n "panel/nueva" -- src tests` sin resultados; `git grep -n "signUp" -- src` solo en `src/app/invitacion/[token]/actions.ts`.

**Commit(s):** `0151256`.

**Pendientes o deuda:** el alta de admins sigue por CLI; no hay UI de filtros/paginación de auditoría. El render autenticado real de `/admin` y la pantalla neutral de `/panel` no se ejercitaron con una sesión real desde el CLI; quedan cubiertos por pruebas con mocks y por el build.

---

## Pruebas de concurrencia de invitaciones

**Fecha:** 2026-12-08

**Qué se pidió:** Escribir las pruebas de concurrencia de `aceptarInvitacion` pendientes de los Prompts 7 y 7.5: dos aceptaciones simultáneas del mismo token para roles `barbero` y `dueno`, y dos aceptaciones simultáneas con el mismo usuario. Verificar una sola membresía, el vínculo del barbero, `usada_at`, errores tipados y el uso de conexiones distintas del pool.

**Qué se hizo y cómo:**

- Nuevo `tests/invitaciones-concurrencia.test.ts` con cuatro pruebas contra `cut_test`:
  - token de barbero + dos usuarios distintos;
  - token de dueño + dos usuarios distintos;
  - mismo usuario aceptando dos veces;
  - el pool de pruebas tiene `max >= 5`.
- Cada escenario usa `Promise.all` con dos llamadas a `aceptarInvitacion`, exige exactamente un `ok`, comprueba que el fallo sea un `InvitacionErrorCode` conocido y valida en base una sola membresía, `barberos.usuario_id` del ganador y `invitaciones.usada_at` no nulo.
- Para demostrar conexiones distintas, la base se envuelve en un proxy que registra `pg_backend_pid()` al abrir cada transacción y usa una barrera para que ambas estén abiertas antes de continuar. La prueba exige dos PIDs distintos.
- Las pruebas pasaron sin modificar `aceptarInvitacion`: la transacción ya usa `FOR UPDATE` y escrituras condicionales con `RETURNING`, por lo que no hubo 2 oks, errores sin tipar ni membresías duplicadas.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Pruebas de concurrencia de invitaciones`.

**Pruebas:** 23 archivos y **271 pruebas passing** (4 nuevas). La evidencia pedida con `Select-String -Path tests\*.test.ts -Pattern "aceptarInvitacion" | Select-String "Promise"` muestra las tres líneas de `Promise.all` en `tests/invitaciones-concurrencia.test.ts`.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test --run` (23 archivos, 271 pruebas) y `pnpm build` sin errores. Docker y `cut-db` se levantaron con `docker compose up -d` antes de correr las pruebas.

**Commit(s):** `67a293f`.

**Pendientes o deuda:** sin cambios pendientes en `aceptarInvitacion`; mantener estas pruebas si se modifica el flujo de invitaciones.

---

## Errores de registro por invitación

**Fecha:** 2026-12-08

**Qué se pidió:** Al fallar `supabase.auth.signUp`, registrar solo `code`, `status` y `message` del error, sin correo, contraseña ni token. Mantener un mensaje genérico para el usuario y añadir mensajes específicos para contraseña débil, límite de envíos y usuario existente, con prueba del cliente simulado.

**Qué se hizo y cómo:**

- `src/app/invitacion/[token]/actions.ts`: ante `error` de Supabase se llama `console.error` con un objeto que contiene exclusivamente `code`, `status` y `message`.
- Mapeo de mensajes: `weak_password` → "La contraseña no cumple los requisitos"; `over_email_send_rate_limit` → "Intenta de nuevo en unos minutos"; `user_already_exists` y `email_exists` → "Si ya tienes cuenta, inicia sesión desde la invitación"; el resto conserva el mensaje genérico.
- `tests/registro-invitacion.test.ts`: pruebas con `signUp` simulado para cada código y una prueba que verifica la llamada exacta a `console.error` y que el registro serializado no contiene correo, contraseña ni token.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Errores de registro por invitación`.

**Pruebas:** 23 archivos y **276 pruebas passing** (5 nuevas).

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test --run` (23 archivos, 276 pruebas) y `pnpm build` sin errores. `next-env.d.ts` se restauró antes de commitear.

**Commit(s):** `83e8bf9`.

**Pendientes o deuda:** sin cambios pendientes; ampliar el mapeo si Supabase agrega códigos nuevos.

---

## Corrección - Prerender bloqueante del panel y deduplicación de sesión

**Fecha:** 2026-12-08

**Qué se pidió:** Corregir el error "Blocking Route: Next.js encountered the unstable value Date.now() while prerendering" en todas las rutas del panel (`/panel`, `/panel/agenda`, `/panel/servicios`, `/panel/barberos`, `/panel/horarios`, `/panel/perfil` y `/panel/ajustes`), sin desactivar Cache Components ni usar `export const dynamic`/`instant = false`. Aplicar el patrón de `/admin` (layout estático + `<Suspense>` + guard async + `await connection()`), mover `requirePanel()` y `searchParams` a los hijos async y reducir consultas/llamadas duplicadas a la sesión.

**Qué se hizo y cómo:**

- Nuevo `src/app/panel/layout.tsx`: cascarón estático con `<Suspense>` y un fallback simple.
- Nuevo `src/app/panel/_lib/panel-guard.tsx`: guard async que solo comprueba la sesión (`requirePanelSession`) y devuelve `children`. No lee nada dinámico fuera del Suspense.
- `src/app/panel/_lib/require-panel.ts`: `requirePanelSession` y `requirePanel` ahora llaman `await connection()` antes de `getUser()`/`getSessionContext()` y están envueltos en `cache()` de React. Así el layout y la página comparten una sola lectura de sesión por petición y el guard no duplica el trabajo. Se conservan las redirecciones: sin sesión a `/login?next=/panel`, admin de plataforma a `/admin`, usuario sin membresía a la pantalla neutral `/panel`, y rol no dueño a `/panel`.
- `src/app/panel/agenda/page.tsx`: se quitó `export const instant = false`. La lectura de `searchParams`, `requirePanel()` y `new Date()` se movió a `AgendaContent`, un componente async dentro de `<Suspense>`; el componente exportado ya solo renderiza el Suspense.
- `src/server/queries/agenda.ts`: `getAgendaSemana` resuelve la barbería y valida el barbero una sola vez y reutiliza `buildAgendaDia` para los siete días, en lugar de repetir `getBarberiaById`/`barberoPertenece` por día.
- `src/server/queries/panel.ts`: `getPrimerosPasos` acepta la barbería ya cargada para no volver a consultarla desde la agenda.
- `tests/panel-guard.test.ts`: se mockea `connection()` de `next/server` para el nuevo guard.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Corrección - Prerender bloqueante del panel y deduplicación de sesión`.

**Consultas por carga de página:** la resolución de sesión/tenant son 4 sentencias de BD (`upsertUsuario`, `getMembresia`, `getBarberoIdForUsuario`, `getBarberiaById`) y 1 `getUser()` en el render; el proxy suma otro `getUser()` para refrescar cookies. El `cache()` de React mantiene una sola lectura de sesión aunque el layout y la página la pidan. Por página: `/panel` 4, `/panel/servicios` 5, `/panel/horarios` 6, `/panel/perfil` 5, `/panel/ajustes` 4, `/panel/barberos` 7 + una por barbero activo y `/panel/agenda` ~13–14 en día y ~32 en semana (antes ~45, al repetir barbería/barbero por día).

**Verificación:** `pnpm typecheck` y `pnpm lint` sin salida (0 errores). `pnpm test --run`: 23 archivos y **276 pruebas passing**. `pnpm build`: compila y todas las rutas del panel quedan como `◐` (Partial Prerender); `/panel/agenda` deja de ser dinámica. En `pnpm dev`, con una sesión real, las siete rutas respondieron 200 y sin "Blocking Route" (`blocking=false`); la terminal no registró nuevas líneas de error.

**Commit(s):** `69cc6fe`.

**Pendientes o deuda:** el proxy y el render siguen validando la sesión con `getUser()`, así que cada navegación hace dos llamadas a Supabase (una para refrescar cookies y otra para autorizar). Para bajarlo a una sola habría que evaluar `getClaims()` con llaves asimétricas o mover el refresco a otro punto; queda fuera de este cambio.

---

## Prompt 7.8 - Shell móvil con sidebar para panel y admin

**Fecha:** 2026-12-08

**Qué se pidió:** Rehacer el cascarón visual del panel y del admin para móvil primero: barra lateral fija en escritorio, barra inferior fija en móvil, enlaces filtrados por rol, hoja "Más", menú de usuario, enlace público con copiar, "primeros pasos" compacto, agenda móvil compacta con botón flotante y `loading.tsx` por módulo, sin tocar lógica de negocio, permisos ni acciones.

**Qué se hizo y cómo:**

- Nuevo `src/lib/navigation.ts` con la navegación pura: `panelNavItems`, `panelMobileNav`, `adminNavItems`, `adminMobileNav`, `esRutaActiva` y `hrefAgenda`. El servidor decide qué enlaces existen por rol y el cliente solo marca la ruta activa.
- Nuevos componentes cliente en `src/app/_components/`: `NavLink` (`usePathname` + `aria-current`), `MobileMore` (hoja "Más" con `Dialog` de `radix-ui`), `UserMenu` (menú de cuenta con correo y salir) y `ShellSkeleton`.
- `PanelShell` se rehízo como shell responsive: barra lateral fija en `md:` con enlaces, enlace público y `CopyLinkButton`; cabecera compacta con nombre y menú de usuario; barra inferior fija en móvil con `env(safe-area-inset-bottom)`. La barra móvil muestra tres accesos principales y "Más": dueño `Agenda/Servicios/Horarios`; barbero `Agenda/Horarios/Perfil`. El prop `active` se retiró y cada página pasa `slug`.
- `AdminShell` usa la misma estructura con `Barberías/Auditoría`, "Ir a mi panel" solo si `tienePanel` y "Salir" en la hoja "Más" y en el menú de cuenta.
- `/admin` se dividió en `/admin` (barberías) y `/admin/auditoria` (auditoría) para que el estado activo sea por ruta. `requireAdmin` ahora calcula `tienePanel` con `getMembresia` y se envuelve en `cache()` para que el guard del layout y la página compartan la validación.
- Agenda: `AgendaToolbar` concentra anterior/fecha/siguiente/Hoy y una segunda fila con Día/Semana y filtro de barbero; se quitaron los botones anterior/siguiente de las tarjetas. En móvil, "Nueva cita" es un FAB sobre la barra inferior y el botón de la cabecera queda solo para escritorio.
- `loading.tsx` en cada módulo del panel y en `/admin` y `/admin/auditoria`, con un esqueleto que imita el shell para evitar saltos de layout.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Prompt 7.8 - Shell móvil y navegación por rol`.

**Pruebas:** 24 archivos y **288 pruebas passing** (12 nuevas: 11 en `tests/navigation.test.ts` y 1 en `tests/admin-guard.test.ts` para `tienePanel`).

**Verificación:** `pnpm typecheck` sin salida; `pnpm lint` sin salida; `pnpm test --run` con 24 archivos y 288 pruebas; `pnpm build` compila y lista `/admin/auditoria`. En `pnpm dev`, con una sesión real, `/panel/agenda`, `/panel/servicios`, `/admin` y `/admin/auditoria` respondieron 200 con el contenido esperado y sin "Blocking Route" en la salida. La petición sin sesión a `/admin` responde 404 en streaming; no es un bloqueo de prerender.

**Commit(s):** `263cc9f`.

**Pendientes o deuda:** validar el shell en Safari iOS/Android reales (alto del FAB y `safe-area-inset-bottom`) y revisar si conviene mover el shell al layout para que el `loading.tsx` conserve la barra lateral sin esqueleto.

---

## Rediseño oscuro del panel e Inicio

**Fecha:** 2026-12-08

**Qué se pidió:** Rediseñar visualmente todo el panel de barbería siguiendo los mockups de Stitch ("Navaja & Estilo"): tema oscuro forzado solo en el panel, restilizar agenda, servicios, barberos, horarios, perfil, ajustes y el shell, y agregar una pantalla nueva de Inicio tipo dashboard. Sin tocar `/admin`, la página pública ni la lógica de negocio.

**Qué se hizo y cómo:**

- `src/app/globals.css`: se agregaron tokens `@theme` (`brand`, `brand-bright`, `brand-muted`, `barber-red`, `status-*`) y la clase `.panel-theme`, que redefine las variables de shadcn a la paleta oscura (`#0B0C0E`, tarjetas `#18191D`, primario `#2563EB`, rojo `#E11D48`, estados semánticos) y fija `color-scheme: dark` e Inter. Al ser variables acotadas por clase, el resto de la app conserva su tema.
- `src/app/layout.tsx`: se cargó Inter con `next/font` (`--font-inter`).
- `src/server/queries/dashboard.ts`: nueva consulta de solo lectura `getInicioResumen` con citas de hoy, completadas, ingresos estimados (sin canceladas), citas de la semana, próxima cita y las próximas 6 citas con sus servicios. Si hay `barberoId`, todas las cifras se limitan a ese barbero.
- `src/app/panel/page.tsx`: `/panel` deja de redirigir a la agenda y ahora renderiza Inicio con saludo, accesos rápidos (nueva cita y copiar enlace), cuatro KPI, "Primeros pasos" colapsable y lista de próximas citas. Se conserva la pantalla neutral para usuarios sin barbería y la redirección de admins de plataforma.
- `src/lib/navigation.ts`: se agregó la sección `inicio` (`/panel`). En móvil el dueño ve `Inicio/Agenda/Servicios/Horarios` + "Más"; el barbero `Inicio/Agenda/Horarios` + "Más" con Perfil.
- `src/app/panel/_components/panel-shell.tsx`: shell oscuro con emblema de barbería, iconos Lucide, estado activo en azul cobalto y barra inferior con iconos. `UserMenu` y `MobileMore` aceptan el tema para sus diálogos portalizados.
- `src/app/_components/shell-skeleton.tsx` y `src/app/panel/layout.tsx`: esqueletos con el tema oscuro.
- Se agregó `PanelPageHeader` y encabezados de página en agenda, servicios, barberos, horarios, perfil y ajustes. Los diálogos del panel reciben `panel-theme` porque Radix los portaliza fuera del árbol del shell.
- `CopyLinkButton` y `NuevaCitaDialog` ganaron props para el estilo de Inicio (etiqueta, icono, ancho completo).

**Decisiones relevantes:** `docs/decisiones.md`, sección `Rediseño oscuro del panel e Inicio`.

**Pruebas:** 24 archivos y **288 pruebas passing**. Se actualizaron las expectativas de `tests/navigation.test.ts` para incluir Inicio y la nueva distribución móvil.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (24 archivos, 288 pruebas) y `pnpm build` sin errores; las rutas del panel siguen como Partial Prerender.

**Commit(s):** pendiente.

**Pendientes o deuda:** validar el rediseño en dispositivos reales, revisar contraste de estados en citas de agenda (hoy usan variantes de `Badge`) y decidir si Inicio debe ocultar ingresos al barbero.

---

## Rediseño visual del admin desde Stitch

**Fecha:** 2026-12-08

**Qué se pidió:** Rediseñar visualmente `/admin` a partir de los mockups de Stitch (administración, auditoría, nueva barbería y éxito), corregir el layout de escritorio del sidebar y reutilizar el tema/tokens del panel. Las cifras debían salir de consultas de solo conteos agregados, sin datos de clientes, con pruebas. Sin tocar lógica, permisos ni acciones.

**Qué se hizo y cómo:**

- Layout: `AdminShell` y `PanelShell` pasaron de `md:grid` a `md:flex` con barra lateral de ancho fijo (`md:w-64 md:shrink-0`), contenido `min-w-0 flex-1` y `overflow-x-hidden` en el cascarón. El contenido usa `max-w-5xl` en vez de `max-w-3xl` centrado, lo que elimina el hueco a la izquierda y evita que el sidebar se recorte. `ShellSkeleton` y los fallbacks de layout usan el mismo esquema.
- Tema: `/admin` reutiliza `.panel-theme` (fondo casi negro, tarjetas carbón, Inter, azul cobalto y rojo carmesí), `UserMenu`/`MobileMore` con el tema y la misma barra inferior con iconos. No se creó un segundo sistema de estilos.
- `/admin`: dashboard con KPI 2x2 (activas, pendientes, suspendidas y citas del último mes), gráfica de barras de citas por semana (4 ventanas de 7 días) y lista de barberías con estado, conteos y acciones. El botón "Nueva barbería" lleva a `/admin/nueva`.
- `/admin/nueva`: formulario visual en 3 pasos (nombre, enlace con vista previa de la URL y WhatsApp), validaciones y Server Action existentes. Al crear, la misma pantalla cambia a un estado de éxito con el enlace de invitación de un solo uso, aviso de que se muestra una vez, expiración y copiar.
- `/admin/auditoria`: registro como línea de tiempo con icono y color por acción, barbería, fecha y correo del admin.
- `getAdminResumen(adminUsuarioId, database, now)` en `src/server/queries/admin.ts`: devuelve únicamente conteos (activas, pendientes, suspendidas, total, citas de 30 días y 4 semanas). Valida al admin con `esAdminPlataforma`, usa `now` inyectable y nunca selecciona `clientes` ni citas individuales.
- `loading.tsx` de `/admin/nueva` agregado; los esqueletos existentes se alinearon al nuevo cascarón.

**Decisiones relevantes:** `docs/decisiones.md`, sección `Rediseño visual del admin desde Stitch`.

**Pruebas:** 24 archivos y **290 pruebas passing** (2 nuevas en `tests/admin.test.ts`): conteos reales del resumen y comprobación de que el JSON devuelto no contiene nombre ni teléfono del cliente, más el rechazo a quien no es admin.

**Verificación:** `pnpm typecheck` y `pnpm lint` sin salida. `pnpm test --run`: 24 archivos, 290 pruebas. `pnpm build`: compila y lista `/admin`, `/admin/auditoria` y `/admin/nueva` como Partial Prerender. En `pnpm dev`, `/admin`, `/admin/auditoria`, `/admin/nueva` y `/panel` respondieron sin "Blocking Route"; sin sesión el guard emite el 404 por streaming.

**Commit(s):** `0a33b53`.

**Pendientes o deuda:** validar el rediseño en dispositivos reales; el avatar del mockup se sustituyó por el menú de iniciales existente; no hay filtros ni paginación de auditoría; el alta de admins sigue por CLI.

---

## Pulido visual: guía, cascarón persistente, esqueletos y movimiento

**Fecha:** 2026-12-08

**Qué se pidió:** Pulir visualmente el panel y `/admin` sin tocar lógica, permisos ni acciones: crear una guía visual permanente, esqueletos con la forma de cada módulo, navegación con respuesta inmediata, animaciones con `prefers-reduced-motion`, estados vacíos útiles, saludo por hora local de la barbería, medir el rendimiento y documentar cada decisión.

**Qué se hizo y cómo:**

- `docs/guia-visual.md`: principios, tokens de color y tipografía, componentes base, reglas de movimiento (150–300 ms, easing `cubic-bezier(0.22, 1, 0.36, 1)`, sin bloquear interacción, respeto a `prefers-reduced-motion`), reglas de esqueletos y estados vacíos.
- `AGENTS.md`: se agregó la regla permanente de leer `docs/guia-visual.md` antes de tocar cualquier interfaz; la numeración quedó 1–7.
- Shell persistente: `PanelGuard` resuelve `requirePanelShell()` y monta `PanelShell` solo cuando hay membresía y barbería; si no, renderiza los hijos sin cascarón para conservar la pantalla neutral de `/panel`. `AdminGuard` resuelve `requireAdmin()` y monta `AdminShell`. Ambos viven en su `layout.tsx` bajo `<Suspense>`. Las páginas del panel y del admin se quedaron solo con contenido; se retiraron imports y variables de usuario/rol que ya no usaban.
- `requirePanelShell` en `src/app/panel/_lib/require-panel.ts`: datos cacheados con `cache()` (usuario, contexto, barbería y base). `requirePanel` ahora se construye sobre ese resultado y conserva las redirecciones; `/panel` también lo usa para no volver a consultar la barbería que ya cargó el guard.
- Esqueletos por módulo en `src/app/panel/_components/skeletons.tsx` y `src/app/admin/_components/skeletons.tsx` (`InicioSkeleton`, `AgendaSkeleton`, `ServiciosSkeleton`, `BarberosSkeleton`, `HorariosSkeleton`, `PerfilSkeleton`, `AjustesSkeleton`, `AdminResumenSkeleton`, `AdminAuditoriaSkeleton`, `AdminNuevaSkeleton`). Los 9 `loading.tsx` y los fallbacks de `Suspense` usan el esqueleto de contenido; `ShellSkeleton` queda solo como fallback del layout en la primera carga.
- `NavigationFeedback` (contexto de `pendingHref`) + `LinkStatusWatcher` (`useLinkStatus` dentro de cada `Link`) + `NavLink` marcan el destino como activo desde el toque y dibujan una barra fina superior. Se mantiene `prefetch`, se ignoran clics con modificadores y el estado se limpia al cambiar de ruta o a los 4 s.
- Movimiento: `globals.css` define `skeleton`, `stagger`, `bar-grow`, `nav-progress` y animaciones de overlay/diálogo, con un bloque global para `prefers-reduced-motion: reduce`. `Button` agregó `active:scale-95`. Los KPIs de Inicio y el admin usan `AnimatedNumber`; la gráfica del admin usa `bar-grow` con retraso escalonado.
- `motion@15.0.1` se usa solo en `AnimatedNumber` (componente cliente pequeño). El resto de las animaciones son CSS. El contador es hidratación-segura (`useSyncExternalStore` para saber si ya montó), anima el valor y deja el valor final en `sr-only`; con movimiento reducido muestra el valor final sin animación.
- Estados vacíos con icono, título, descripción y acción en Inicio, Agenda, Servicios, Barberos, Horarios, Perfil, Admin (barberías) y Auditoría. Se agregó `EmptyState` reutilizable.
- Saludo y primer nombre se movieron a `src/lib/greeting.ts`, con pruebas de límites de hora y de nombres; el saludo usa la hora local de la barbería (`utcToLocal`).

**Decisiones relevantes:** `docs/decisiones.md`, sección `Pulido visual - cascarón persistente, esqueletos y movimiento`.

**Pruebas:** 25 archivos y **296 pruebas passing** (6 nuevas en `tests/greeting.test.ts`). `pnpm typecheck` y `pnpm lint` sin salida (0 errores). `pnpm build` compila y deja `/panel`, `/panel/*`, `/admin`, `/admin/auditoria` y `/admin/nueva` como Partial Prerender.

**Medición de rendimiento:**

- JS de cliente en `.next/static/chunks`: antes **26 archivos, 880.7 KB raw / 289.0 KB gzip**; después **28 archivos, 893.9 KB raw / 291.0 KB gzip**. El delta neto es **+13.2 KB raw / +2.0 KB gzip** (Turbopack reempaquetó chunks). El chunk de `motion` mide **75.0 KB raw / 27.7 KB gzip**.
- TTFB con `pnpm start` y 5 peticiones por ruta, sin sesión: `/` 43.6 ms, `/login` 63.2 ms, `/panel` 16.6 ms, `/panel/agenda` 14.0 ms, `/panel/servicios` 13.7 ms, `/panel/barberos` 14.5 ms, `/panel/horarios` 14.7 ms, `/panel/perfil` 13.7 ms, `/panel/ajustes` 13.4 ms, `/admin` 74.8 ms, `/admin/auditoria` 64.7 ms, `/admin/nueva` 61.7 ms. Las rutas del panel sin sesión redirigen a login; la navegación autenticada entre módulos no se pudo cronometrar desde el CLI porque no hay credenciales de prueba. La persistencia del cascarón se validó por estructura (guard en layout, `children` como contenido, `prefetch` y esqueletos de contenido).

**Commit(s):** `7ad3f39` (pulido visual, guía y pruebas).

**Pendientes o deuda:** validar el pulido en dispositivos reales; medir la navegación autenticada con una sesión real; revisar contraste de estados en agenda; no hay Playwright en el proyecto; el saludo depende de la hora local de la barbería y no del navegador.

---

## SQL de importación para Supabase

**Fecha:** 2026-12-08

**Qué se pidió:** Generar un único archivo SQL listo para importar en Supabase, sin ejecutar migraciones, para hacer las pruebas después.

**Qué se hizo y cómo:**

- `esquema-supabase.sql` en la raíz: transacción única con `BEGIN`/`COMMIT`, las 14 tablas públicas, enums, índices, uniques, PK, checks, FKs, `citas_sin_traslape` y RLS en las 14 tablas.
- Se eliminaron los meta-comandos `psql` (`\restrict`/`\unrestrict`), el esquema/tabla `drizzle.__drizzle_migrations` y los `SET` de `search_path`/`row_security` del dump.
- Se agregaron `REVOKE` explícitos para `anon` y `authenticated` sobre tablas, secuencias, funciones y `CREATE` del esquema `public`, además de `ALTER DEFAULT PRIVILEGES`.
- `.gitignore`: `esquema-*.sql` para no commitear ni el dump ni el SQL generado.
- El archivo es fiel al esquema Drizzle actual; no incluye el hardening pendiente (FKs faltantes, checks, `NOT NULL` en `citas.estado`/`origen`, índices de agenda). Esos cambios requieren una migración Drizzle nueva.
- Al omitir `drizzle.__drizzle_migrations`, este SQL no deja preparado `pnpm db:migrate` para Supabase; si más adelante se usa Drizzle Migrate, hay que correrlo sobre una base vacía o reconciliar el historial.

**Validación local:**

- Se creó una base temporal `cut_supabase_check` en PostgreSQL 16 y se importó el archivo completo. Resultado: 14 tablas públicas, 14 con RLS, 9 FKs, 0 políticas, `citas_sin_traslape` presente y `btree_gist` en `public`; sin privilegios para `anon`/`authenticated`.
- La base temporal y los roles `anon`/`authenticated` creados solo para la prueba se eliminaron después.

**Verificación:**

- `pnpm typecheck` sin salida.
- `pnpm lint` sin salida.
- `pnpm test --run`: 25 archivos, **296 pruebas passing**.
- `pnpm build`: compila correctamente; las rutas del panel y admin siguen como Partial Prerender.

**Commit(s):** pendiente.

**Pendientes o deuda:** importar el SQL en Supabase y probar la app contra ese proyecto; después crear la migración Drizzle de hardening para eliminar el drift entre el SQL y `src/db/schema/`.

---

## Validación de Supabase, pooler y diagnóstico del login

**Fecha:** 2026-12-08

**Qué se pidió:** Verificar la conexión a Supabase, comparar el esquema real con las migraciones, revisar `prepare` para transaction pooler, buscar hardcodes, comprobar el manejo de sesión sin usuario o membresía, diagnosticar el login de barbería, documentar el reset y correr todas las verificaciones.

**Qué se hizo y cómo:**

- Se validó el proyecto CUT con `supabase db query --linked --project-ref ...` (Management API, solo lectura). Resultado: 14 tablas públicas, 108 columnas, 30 constraints, 39 índices, 9 FKs, 14 tablas con RLS, 0 políticas, `citas_sin_traslape`, `btree_gist` en `public`, 3 enums y sin `drizzle.__drizzle_migrations`. La comparación de columnas, constraints, índices, políticas y enums contra la base local dio 0 diferencias; solo cambia la impresión del `WHERE` de la constraint de exclusión entre PostgreSQL 16 y 17.
- Se comprobó también por PostgREST con la llave anónima que las 14 tablas y sus columnas existen en Supabase; `anon` recibe `permission denied`, consistente con los `REVOKE` del SQL.
- Datos de Supabase: 0 usuarios, 0 membresías, 0 barberías, 0 admins, 0 invitaciones y 0 citas en `public`; 4 usuarios en Auth, los 4 confirmados y con login, el último el 2026-12-08 23:35 UTC. Los datos públicos están vacíos, pero las credenciales de Auth funcionan.
- `.env.local` sigue apuntando a `localhost:5433/cut`: la app en local no está usando la base de Supabase. En local hay 2 usuarios, 1 membresía, 2 barberías, 1 admin y 4 invitaciones; 2 UUID de Auth coinciden con usuarios locales y solo 1 tiene membresía. Por eso una cuenta de Auth sin membresía cae en la pantalla neutral de `/panel`; no es un error de contraseña.
- `getSessionContext` ya maneja bien los casos sin usuario (`getSessionUser` devuelve `null`) y sin membresía (`getSessionContext` devuelve `null`). La pantalla neutral y las redirecciones existentes están cubiertas por `tests/session.test.ts` y `tests/panel-guard.test.ts`. El `catch` de `getSessionUser` oculta errores de base y devuelve `null`; no se cambió para no alterar el comportamiento.
- `git grep` de `localhost`, `5433` y `127.0.0.1` en `src` y `scripts` no encontró hardcodes. Las cadenas locales solo viven en `.env.local` y `.env.example`.
- Se agregó `src/db/connection-options.ts` con `usesTransactionPooler(url)` (puerto `6543`). `src/db/index.ts`, `src/server/db.ts`, `scripts/seed.ts`, `scripts/admin-crear.ts` y `tests/helpers/test-db.ts` usan `prepare: false` solo en transaction pooler; en `5432`, `5433` o sin puerto conservan prepared statements.
- Se documentaron la validación, la causa del login, el pooler y el reset/bootstrap en `docs/decisiones.md`. El reset solo borra las tablas de la app, el esquema `drizzle` y los enums; no toca `auth`, `storage` ni `extensions`. El bootstrap crea un usuario en Auth, inicia sesión una vez, ejecuta `pnpm admin:crear`, crea la barbería desde `/admin/nueva` y comparte la invitación del dueño. `pnpm db:seed` queda prohibido para Supabase.

**Pruebas y verificación:**

- Se agregó `tests/db-connection.test.ts` con 5 casos del detector de transaction pooler.
- `pnpm typecheck` sin salida.
- `pnpm lint` sin salida.
- `pnpm test --run`: 26 archivos, **301 pruebas passing**.
- `pnpm build`: compila correctamente; las rutas del panel y admin siguen como Partial Prerender.

**Commit(s):** `2c4bcd2`.

**Pendientes o deuda:** cambiar `DATABASE_URL` a la cadena de Supabase si se quiere que la app local use ese proyecto; hacer el bootstrap de datos; separar `TEST_DATABASE_URL` antes de apuntar las pruebas a Supabase; crear la migración Drizzle de hardening para eliminar el drift entre el SQL y `src/db/schema/`.

---

## Corrección - función no serializable en `AnimatedNumber`

**Fecha:** 2026-12-08

**Qué se pidió:** Corregir el error al iniciar sesión con una cuenta de barbería: `Functions cannot be passed directly to Client Components... {value: 0, format: function}`.

**Qué se hizo y cómo:**

- La causa era que `src/app/panel/page.tsx` pasaba `format={formatMxn}` desde un Server Component a `AnimatedNumber`, que es Client Component. Las funciones no se pueden serializar en la frontera servidor/cliente.
- `AnimatedNumber` ahora recibe `format?: "number" | "mxn"` (string serializable) y resuelve el formateo dentro del cliente importando `formatMxn` desde `src/lib/format.ts`.
- La página de Inicio usa `format="mxn"`. El resto de usos conserva el formato numérico por defecto.
- Se retiró el import de `formatMxn` que quedó sin uso en `src/app/panel/page.tsx`.

**Verificación:**

- `pnpm typecheck` sin salida.
- `pnpm lint` sin salida.
- `pnpm test --run`: 26 archivos, **301 pruebas passing**.
- `pnpm build`: compila correctamente; las rutas del panel y admin siguen como Partial Prerender.

**Commit(s):** incluido en el commit de esta corrección.

**Pendientes o deuda:** validar el login real de la cuenta de barbería en el navegador; no hay credenciales de prueba en el CLI.

---

## Supabase para la app, Docker para las pruebas

**Fecha:** 2026-12-09

**Qué se pidió:** Garantizar que la app use la base de Supabase mientras las pruebas nunca la tocan; verificar la cadena `DATABASE_URL` (enmascarada) y la conexión con una consulta simple; separar `TEST_DATABASE_URL` con una guarda que rechace hosts no locales o bases que no terminen en `_test`; ajustar `prepare` según el puerto del pooler; confirmar que `db:seed` se niega a correr fuera de localhost; diagnosticar el login de barbería y garantizar que `getSessionContext` maneje usuarios autenticados sin fila en `usuarios` y sin membresía; documentar el procedimiento de reinicio.

**Qué se hizo y cómo:**

- **Verificación de la cadena (enmascarada):** se leyó `DATABASE_URL` de `.env.local` sin imprimir su valor. El host efectivo reportado fue `localhost:5433/cut` (no Supabase) y la consulta `select current_database(), current_user, version()` respondió `CONEXION OK db=cut usuario=cutuser` sobre PostgreSQL 16.16 de Docker. No hay `DATABASE_URL` en el entorno del proceso que sobrescriba el archivo.
- **Aislamiento de pruebas:** `tests/helpers/test-database-url.ts` centraliza `getTestDatabaseUrl()` y `assertSafeTestDatabaseUrl()`; usa `TEST_DATABASE_URL` o, si no existe, `localhost:5433/cut_test`. Rechaza cualquier host que no sea `localhost`/`127.0.0.1`/`[::1]` y cualquier base que no termine en `_test`. `tests/global-setup.ts` y `tests/helpers/test-db.ts` obtienen la cadena solo por ese helper, y `vitest.config.mts` no carga `.env.local`, por lo que las pruebas nunca leen `DATABASE_URL` de la app. `tests/test-database-url.test.ts` cubre la guarda.
- **Pooler:** `src/db/connection-options.ts` expone `usesTransactionPooler(url)` (puerto `6543`) e `isLocalDatabaseHost`/`isLocalDatabaseUrl`. `src/db/index.ts`, `src/server/db.ts`, `scripts/seed.ts`, `scripts/admin-crear.ts`, `tests/global-setup.ts` y `tests/helpers/test-db.ts` activan `prepare: false` solo en transaction pooler; en session pooler/directa (`5432`) y local (`5433`) mantienen prepared statements. Documentado en `docs/decisiones.md`.
- **Sin hardcodes:** `git grep -n "localhost\|5433\|127.0.0.1" -- src scripts drizzle.config.ts` solo devuelve la lista de hosts locales de `src/db/connection-options.ts`; la app, `admin:crear`, `db:migrate` y `db:seed` usan `DATABASE_URL`. `pnpm db:seed` se niega a correr si el host no es local.
- **Login de barbería:** el fallo previo era pasar una función (`formatMxn`) a `AnimatedNumber` (Client Component), corregido en `d7493b5`; y cuentas de Supabase Auth sin membresía que caen en la pantalla neutral de `/panel`, no en un error de contraseña. `getSessionUser` hace `upsertUsuario` (crea la fila en `usuarios` si no existe y devuelve `null` si falla), y `getSessionContext` devuelve `null` sin membresía. `requirePanelShell` no redirige en ese caso; `/panel` muestra `SinBarberia` y `requirePanel` manda a `/panel` (o `/admin` si es admin de plataforma), sin bucle porque `/login` no redirige a usuarios autenticados. Cubierto por `tests/session.test.ts` (upsert, sin membresía, aislamiento) y `tests/panel-guard.test.ts` (neutral, admin, login).
- **Procedimiento de reinicio / primer acceso:** 1) crear el usuario en Supabase Auth y confirmarlo; 2) iniciar sesión una vez para que `getSessionUser` cree la fila en `public.usuarios`; 3) con `DATABASE_URL` apuntando a Supabase (Session pooler 5432), correr `pnpm admin:crear <correo>`; 4) entrar a `/admin/nueva` y crear la barbería; 5) compartir la invitación del dueño desde `/admin`; el dueño se registra desde `/invitacion/[token]` y entra al panel; las invitaciones de barberos se generan desde `/panel/barberos`. Las pruebas y el seed demo siguen usando Docker (`localhost:5433/cut_test` y `localhost:5433/cut`).

**Decisiones relevantes:** `docs/decisiones.md`, secciones "Transaction pooler y `prepare`", "Reset y bootstrap de Supabase" y "Validación del esquema real de Supabase y causa del login".

**Pruebas:** `pnpm test --run`: 27 archivos y **309 pruebas passing** (5 de la guarda de `TEST_DATABASE_URL` y 3 de `isLocalDatabaseUrl`).

**Verificación:** `pnpm typecheck` sin salida; `pnpm lint` sin salida; `pnpm test --run` 27 archivos/309 pruebas; `pnpm build` compila y mantiene las rutas del panel/admin como Partial Prerender.

**Commit(s):** `e8d7973` (código: aislamiento de pruebas, guarda de `db:seed` y detección de pooler) y el commit de esta bitácora.

**Pendientes o deuda:** `.env.local` sigue apuntando a `localhost:5433/cut`; para que la app use Supabase hay que guardar ahí la cadena del Session pooler (5432). No se pudo probar la conexión contra Supabase desde el CLI porque esa cadena no está en el archivo. `db:seed` permanece prohibido en Supabase.

---

## Validación y saneamiento de `DATABASE_URL`

**Fecha:** 2026-12-09

**Qué se pidió:** Diagnosticar sin revelar secretos por qué `DATABASE_URL` provoca `ENOTFOUND`, validarla con Zod + `new URL()` en `src/config/env.ts` y `src/db/connection-options.ts`, sanear los errores de conexión para que nunca impriman la cadena ni la contraseña, agregar pruebas con cadenas falsas y verificar todo.

**Diagnóstico (solo booleanos, host y longitud de contraseña):**

- La cadena actual de `.env.local` usa `postgresql:`, no tiene corchetes, comillas ni espacios, tiene exactamente un `@`, apunta al host `aws-1-us-west-2.pooler.supabase.com` (sí es pooler), puerto `5432`, el usuario empieza con `postgres.` y la contraseña mide 17 caracteres.
- Defecto exacto: la contraseña contiene un `?` literal sin codificar. `new URL()` interpreta `?` como inicio de la query, deja el host vacío y lanza `TypeError: Invalid URL`; al reconstruir la cadena con `encodeURIComponent` sí parsea. Por eso el cliente termina con un host inválido y reporta `ENOTFOUND`.
- Corrección para el usuario: reemplazar `?` por `%3F` en la contraseña de la cadena (o usar una contraseña sin caracteres especiales). No se editó `.env.local`.

**Qué se hizo y cómo:**

- `src/db/connection-options.ts`: nueva validación con Zod + `new URL()` que devuelve `{ ok: true }` o `{ ok: false, code, message }` sin incluir el valor. Detecta `FALTA`, `ESPACIOS`, `CORCHETES`, `COMILLAS`, `ARROBAS` (más de un `@`), `CARACTER_INVALIDO` (`?`, `#`, `/`, `\` y `%` mal codificado), `PROTOCOLO`, `PUERTO_INVALIDO`, `HOST_INVALIDO` y `URL_INVALIDA`. Solo acepta PostgreSQL local o `*.pooler.supabase.com`; en el pooler el puerto debe ser 5432 o 6543.
- `src/config/env.ts`: llama a `assertValidDatabaseUrl` al arrancar el runtime Node; omite la validación en `phase-production-build` y en Edge para que el build no dependa de una cadena válida y el proxy no abra conexiones.
- `src/db/connection-errors.ts`: `sanitizeConnectionText` reemplaza cualquier `postgres://`/`postgresql://...` por `postgresql://***`; `getConnectionErrorCode` lee `error.code` o `error.cause.code`; `sanitizeConnectionError` imprime mensaje saneado más el código.
- `src/db/index.ts`, `src/server/db.ts`, `scripts/seed.ts`, `scripts/admin-crear.ts` y `drizzle.config.ts` usan `assertValidDatabaseUrl`; los dos scripts imprimen el catch con `sanitizeConnectionError`.
- Se eliminó el script temporal de diagnóstico y el archivo suelto `probar-db.mjs` para no dejar cadenas de conexión fuera de `.env.local`.

**Decisiones relevantes:** `docs/decisiones.md`, sección "Validación y saneamiento de `DATABASE_URL`". La validación no se ejecuta durante el build y el saneamiento enmascara la cadena completa, incluida la contraseña.

**Pruebas:** `tests/database-url.test.ts` con 21 pruebas: cadenas válidas (pooler 5432/6543, local, `postgres://` y `%3F` codificado); rechazo de corchetes, doble `@`, sin `@`, `?`, `#` y `%` sin codificar, host directo de Supabase, puerto inválido, protocolo incorrecto, espacios, comillas, vacío y ausente; y saneamiento de errores con `ENOTFOUND` en `cause`. Total del proyecto: 28 archivos y **330 pruebas passing**.

**Verificación:**

- `pnpm typecheck` sin salida.
- `pnpm lint` sin salida.
- `pnpm test --run`: 28 archivos, **330 pruebas passing**.
- `pnpm build`: compila correctamente; panel y admin siguen como Partial Prerender.
- `pnpm admin:crear alguien@example.com` con la cadena actual responde sin revelar el valor: `DATABASE_URL inválida (CARACTER_INVALIDO): La contraseña de DATABASE_URL contiene "?" sin codificar: usa %3F o simplifica la contraseña.`

**Commit(s):** `7d65c9e` (validación y saneamiento) y el commit de esta bitácora.

**Pendientes o deuda:** corregir el `?` en `.env.local` como `%3F` y volver a probar la conexión; si se usa un host directo de Supabase, cambiar a la cadena del pooler. La validación intencionalmente rechaza hosts remotos que no sean pooler de Supabase.

---

## Diagnóstico y corrección del login silencioso

**Fecha:** 2026-12-09

**Qué se pidió:** Diagnosticar por qué el login vuelve al formulario sin un error útil, registrar solo `code`, `status` y `message` de Supabase, distinguir credenciales inválidas, correo sin confirmar y fallo posterior al login, verificar el upsert en `usuarios` y descartar un bucle de redirección a `/login`, comparar los refs de Supabase sin imprimir claves y cubrir cada rama con un cliente Supabase simulado.

**Diagnóstico:**

- `NEXT_PUBLIC_SUPABASE_URL` y `DATABASE_URL` pertenecen al mismo proyecto: el ref de ambas cadenas es el mismo. La anon key es de tipo publishable; `/auth/v1/settings` respondió 200 con la key y 401 sin ella, así que la key corresponde al proyecto. No se imprimieron claves.
- En Auth existía un usuario confirmado con `last_sign_in_at` reciente, pero `public.usuarios` seguía vacío.
- La app que respondía en el puerto 3000 se había iniciado a las 15:19, antes de que `.env.local` se corrigiera a las 15:39. Ese proceso conservaba la `DATABASE_URL` anterior con el `?` sin codificar. `getSessionUser` atrapaba el fallo de conexión y devolvía `null`, por lo que `/panel` redirigía en silencio a `/login?next=/panel`.
- Se reprodujo el flujo con un usuario temporal de Auth y una cookie creada con el mismo `createServerClient` de `@supabase/ssr`: contra el servidor viejo no se creó la fila ni se mostró el panel neutral; contra un `next start` nuevo en el puerto 3100, con el `.env.local` corregido, se creó la fila y `/panel` mostró la pantalla neutral sin bucle. El usuario temporal y su fila se eliminaron al terminar.

**Qué se hizo y cómo:**

- `loginAction` ahora hace upsert explícito en `usuarios` con `upsertUsuarioDesdeAuth` antes de redirigir. Si el upsert falla, registra el error saneado y devuelve un mensaje neutral sin redirigir; ya no se puede quedar en un bucle silencioso.
- Los errores de Supabase se registran solo con `{ code, status, message }`. El correo y la contraseña nunca se registran. Se distinguen `email_not_confirmed`, límite de intentos y credenciales inválidas con mensajes en español.
- `safeNextPath` rechaza `https://`, `//` y rutas que empiezan con `/login`, para que un `next` manipulado no vuelva al formulario. El campo `next` acepta `null`/ausente sin romper la validación.
- `getSessionUser` ya no descarta el error del upsert: lo registra con `sanitizeConnectionError`, que enmascara cualquier cadena `postgres://`/`postgresql://` y conserva el código.
- `src/server/session.ts` expone `upsertUsuarioDesdeAuth`, que centraliza el mapeo de `user_metadata` a `usuarios` y reutiliza `upsertUsuario`.
- `proxy.ts` y `requirePanelSession` solo redirigen a `/login` cuando no hay usuario de Supabase o no se pudo registrar; `/login` no redirige a usuarios autenticados, así que no hay ciclo entre ambos guards.

**Decisiones relevantes:** `docs/decisiones.md`, sección "Causa del login silencioso y upsert explícito". El login falla visiblemente si no se puede escribir en `usuarios`, en vez de autenticar y redirigir a una pantalla que expulsa al usuario.

**Pruebas:** `tests/login.test.ts` con 13 pruebas y un cliente Supabase simulado: validación, credenciales inválidas sin filtrar datos, correo sin confirmar, límite de intentos, upsert y redirección a `next`, `next` inseguro o `/login`, fallo del upsert con cadena enmascarada, usuario ausente y usuario sin correo. Total del proyecto: 29 archivos y **343 pruebas passing**.

**Verificación:**

- `pnpm typecheck` sin salida.
- `pnpm lint` sin salida.
- `pnpm test --run`: 29 archivos, **343 pruebas passing**.
- `pnpm build`: compila correctamente; login, panel y admin siguen como Partial Prerender.
- E2E con usuario temporal: login con cookie SSR, `/panel` neutral y fila creada en `usuarios` contra el servidor con el entorno corregido; sin fila ni acceso contra el servidor viejo.

**Commit(s):** incluido en el commit de esta corrección.

**Pendientes o deuda:** reiniciar el `next start` del puerto 3000 para que cargue el `.env.local` corregido y el build nuevo; el proceso que estaba activo conservaba el entorno anterior. Las pruebas de login usan el cliente simulado; no hay credenciales reales en el CLI.

---

## Rediseño público desde Stitch y disponibilidad en lote

**Fecha:** 2026-12-10

**Qué se pidió:** Rediseñar con los mockups de Stitch las pantallas públicas y de acceso, sin alterar la lógica; optimizar la disponibilidad y medir sus consultas; verificar typecheck, lint, pruebas y build; documentar lo omitido y entregar tabla pantalla por pantalla.

**Qué se hizo y cómo:**

- Se revisaron `docs/bitacora.md`, `docs/decisiones.md`, `docs/guia-visual.md` y los ocho mockups de `docs/diseno/publico/stitch_barber_saas_mobile_dashboard/`.
- Docker Desktop no estaba corriendo; se inició y `docker compose up -d` dejó PostgreSQL disponible en `localhost:5433` (`cut-db`).
- Se creó `PublicShell`/`PublicHeader` con `.panel-theme` para unificar el tema oscuro, la marca, la dirección y el enlace de WhatsApp. El logo se resuelve con las iniciales del negocio.
- `/[slug]` quedó en cuatro pasos con progreso, barra de resumen fija, esqueletos con forma de horarios, reintento y mensajes de error. Se conservaron la validación de nombre/teléfono, el honeypot, las Server Actions y el token de cancelación.
- La confirmación muestra el resumen real, la dirección, el enlace de cancelación con botón de copiar y WhatsApp. La página de cancelación muestra el estado con badge, datos del cliente y un diálogo inferior de confirmación; los estados inválidos o no cancelables tienen salidas claras.
- Login, invitación y “sin barbería” se rediseñaron con el mismo tema. Se añadió `PasswordInput` para mostrar/ocultar la contraseña y se conservaron los mensajes de error, el parámetro `next` seguro y el registro exclusivo por invitación.
- La disponibilidad pasó a resolver barbería/servicio/barbero una vez y a cargar horarios, bloqueos y citas en lote con `getDaysDataForBarbers` y `listServicioOverrides`. El total medido con `postgres` en modo `debug` es **7 consultas** por petición, incluida la opción `"any"` con dos barberos.
- La precarga del día siguiente es oportunista; las respuestas obsoletas se descartan con un identificador monotónico. Se corrigió la rama de precarga para que no actualice la UI del día visible.
- `PublicCita` incorpora `direccion` y `clienteNombre` mediante un left join a `clientes`; no se agregaron consultas por pantalla.
- Se actualizaron `docs/guia-visual.md` y `docs/decisiones.md`, y se añadieron `tests/availability-queries.test.ts` y los mockups.

**Tabla por pantalla:**

| Pantalla | Se conservó | Cambios principales | Omitido |
| --- | --- | --- | --- |
| `/[slug]` reserva | Servicios, barberos, fechas, horarios, validación, honeypot y Server Actions | Cuatro pasos, progreso, resumen fijo, cabecera con marca, esqueletos, reintento y precarga | Acciones sin backend como agregar al calendario; logo real (se usan iniciales) |
| `/[slug]/cita/confirmada` | Lectura por cookie, WhatsApp y enlace de cancelación | Ticket de confirmación, dirección, botón de copiar enlace y acciones finales | Zona horaria técnica; “agregar al calendario” |
| `/cancelar/[token]` válida | Búsqueda global por token, estados y plazo | Badge de estado, resumen, cliente y diálogo inferior | Ninguno adicional |
| `/cancelar/[token]` inválida/no cancelable | Mensaje genérico y estados no cancelables | Tarjeta centrada, icono de error y contacto por WhatsApp | Acciones que el producto no permite |
| `/login` | `loginAction`, `next` seguro, upsert y mensajes | Shell oscuro, banner de error, campos y `PasswordInput` | Textos/acciones ficticias del mockup |
| `/invitacion/[token]` | Registro solo por invitación, aceptar y validar token | Cabecera con iniciales, formularios oscuros y toggle de contraseña | Registro público |
| `/panel` sin barbería | Cerrar sesión y mensaje neutral | Tarjeta con icono, explicación y botón “Salir” | Datos de ejemplo |

**Pruebas:**

- `tests/availability-queries.test.ts` verifica 7 consultas y que `barberias`, `servicios` y `barberos` se consulten una sola vez.

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin errores.
- `pnpm lint`: `$ eslint` sin errores.
- `pnpm test --run`: **30 archivos, 345 pruebas passing** en 80.08 s.
- `pnpm build`: `✓ Compiled successfully in 1570ms`; TypeScript en 4.5 s; 20/20 páginas; sin rutas bloqueantes. Las rutas públicas siguen como Partial Prerender.

**Commit(s):** `eac85bc` (rediseño, optimización y pruebas) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente en un navegador móvil con datos demo y credenciales reales; el CLI no tiene sesión de barbería. No se midió TTFB ni se automatizó un E2E visual en esta tarea.

---

## Fase E: suscripciones, notas internas y detalle de barbería

**Fecha:** 2026-12-10

**Qué se pidió:** Implementar suscripciones y notas internas de administración, consultas agregadas, acciones de plan y pagos, filtros y tarjetas de alerta en `/admin`, página de detalle por barbería y pruebas, sin exponer datos personales de clientes y sin tocar Supabase, Mercado Pago, correos ni deploy.

**Qué se hizo y cómo:**

- Esquema `suscripciones` (una por barbería, plan/prueba-básico-pro, pago/pendiente-pagado-exento, vencimiento, monto en centavos, autor) y `notas_admin` (texto de 1 a 2000 caracteres, autor y FK). Migración `0007_smart_nehzno.sql` con backfill idempotente de suscripciones `prueba`/`pendiente` para barberías existentes y RLS sin políticas en ambas tablas.
- El alta de barberías desde `/admin` crea la suscripción en la misma transacción. Las acciones nuevas `cambiarPlan`, `registrarPago`, `crearNota`, `editarNota` y `borrarNota` validan con Zod, verifican `admins_plataforma`, usan transacción y escriben auditoría sin secretos ni texto de notas.
- `src/server/queries/admin.ts` incorpora `buscarBarberiasAdmin` (texto por nombre/slug, estado, plan, vencidas, por vencer, inactivas y paginación), `getAdminBarberiaDetalle`, `getAdminAlertas`, `listNotasAdmin` y `listAuditoriaBarberia`. Los agregados se cargan en lote; no se consultan clientes ni citas individuales.
- `/admin` muestra tarjetas de por vencer, vencidas e inactivas, formulario de búsqueda/filtros y enlace a cada detalle. `/admin/barberias/[id]` muestra métricas, plan y pago editables, vencimiento, invitación del dueño, notas CRUD y auditoría, con esqueletos de carga y Suspense.
- Pruebas nuevas en `tests/admin-suscripciones.test.ts`: backfill idempotente, RLS sin políticas, alta atómica, filtros y paginación, última actividad e inactividad, vencida sin suspensión, pagos, notas con auditoría sin contenido, aislamiento de notas y rechazo a no administradores, además de una prueba explícita de que ninguna consulta de administración expone nombre o teléfono de clientes.

**Pruebas:** 31 archivos y **359 pruebas passing** (345 previas + 14 nuevas).

**Verificación:**

- `pnpm typecheck`: sin errores.
- `pnpm lint`: sin errores ni advertencias.
- `pnpm test --run`: 31 archivos, **359 pruebas passing**.
- `pnpm build`: compila correctamente; `/admin` y `/admin/barberias/[id]` quedan como Partial Prerender y no hay rutas bloqueantes.

**Incidente:** se ejecutó una vez `pnpm db:migrate` sin `DATABASE_URL` local y tomó `.env.local` (pooler de Supabase); falló con código 1 y no se reintentó contra Supabase. La migración se aplicó en local con `postgresql://cutuser:cutpass@localhost:5433/cut` y su SQL se aplicó manualmente en Supabase; **Supabase queda en la migración 0007**.

**Commit(s):** `1ab6895` (esquema, acciones, UI y pruebas) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente el detalle en móvil con datos reales.

---

## Protección de `db:migrate` contra Supabase

**Fecha:** 2026-12-10

**Qué se pidió:** Evitar que `pnpm db:migrate` corra por accidente contra Supabase. Debe usar `MIGRATE_DATABASE_URL` (por defecto `localhost:5433/cut`), negarse si el host no es local, no imprimir secretos, tener prueba de la guarda y documentar el flujo de migraciones.

**Qué se hizo y cómo:**

- `pnpm db:migrate` ahora ejecuta `scripts/db-migrate.ts` en lugar de `drizzle-kit migrate`. El script resuelve `MIGRATE_DATABASE_URL`; si no existe o está vacía, usa `postgresql://cutuser:cutpass@localhost:5433/cut`.
- La guarda pura vive en `src/db/migrate-url.ts`: acepta solo `localhost`, `127.0.0.1` y `[::1]`; cualquier otro host devuelve `HOST_NO_LOCAL` y las cadenas inválidas `URL_INVALIDA`. Los mensajes no incluyen la cadena, la contraseña ni el host remoto.
- El script aplica las migraciones con `drizzle-orm/postgres-js/migrator`, sin volver a leer `.env.local`, e imprime solo el host local. Si la guarda falla, sale con código 1 antes de conectar.
- Se ajustó `validateDatabaseUrl` para revisar corchetes solo en las credenciales y permitir hosts IPv6 locales como `[::1]`, conservando la detección de `[YOUR-PASSWORD]`.
- Pruebas nuevas en `tests/migrate-url.test.ts`: valor por defecto, variable vacía, hosts locales, rechazo al pooler de Supabase y a cualquier host no local, protocolo inválido y credenciales inválidas, verificando que los mensajes no filtran la cadena.

**Flujo de migraciones:** para una migración nueva se corre `pnpm db:generate`, se revisa el SQL generado en `src/db/migrations/` y se pega manualmente en el SQL Editor de Supabase. No se ejecuta `pnpm db:migrate` contra Supabase. **Supabase está en la migración 0007.**

**Pruebas:** 32 archivos y **365 pruebas passing** (359 previas + 6 nuevas).

**Verificación:**

- `pnpm typecheck`: sin errores.
- `pnpm lint`: sin errores.
- `pnpm test --run`: 32 archivos, **365 pruebas passing**.
- `pnpm build`: compila correctamente; sin rutas bloqueantes.
- Guarda probada por CLI: con `MIGRATE_DATABASE_URL` apuntando al pooler de Supabase, `pnpm db:migrate` salió con código 1 y mensaje que no imprimió la cadena; con el valor por defecto aplicó las migraciones locales y terminó con código 0.

**Commit(s):** `70f5690` (guarda, script y pruebas) y el commit de esta bitácora.

**Pendientes o deuda:** `db:studio` sigue usando `DATABASE_URL` de `.env.local`; no se tocó porque solo `db:migrate` estaba en el alcance.

---

## Fase C: marca, avisos y módulos por barbería

**Fecha:** 2026-12-22

**Qué se pidió:** Implementar la personalización de marca por barbería (logo, color de acento, descripción e Instagram), avisos informativos con vigencia por fechas, la base de módulos por barbería, las páginas del panel solo para dueño, la integración en la página pública, pruebas completas, verificación y documentación con el SQL exacto para Supabase. Sin tocar lealtad, precios temporales, deploy ni Supabase.

**Qué se hizo y cómo:**

- Esquema Drizzle y migración `0008_ancient_joseph.sql`: columnas nullable en `barberias` (`logo_path`, `color_acento`, `descripcion`, `instagram`) con checks de hex, longitud de descripción (280) e Instagram (200); tabla `avisos` con enum `aviso_tipo` (`info`/`importante`), checks de texto (1–200) y `fin_at > inicio_at`, índice por `barberia_id` y FK; tabla `barberia_modulos` con PK compuesta `(barberia_id, modulo)` y check de longitud. RLS habilitado sin políticas en `avisos` y `barberia_modulos`. Se actualizó `truncateAll()` para las pruebas.
- Librerías puras: `src/lib/marca.ts` (paleta sugerida, validación hex, contraste WCAG mínimo 3:1 contra `#0b0c0e`, variables CSS de tema, normalización de Instagram), `src/lib/modulos.ts` (`moduloActivo`), `src/lib/avisos.ts` (rango local→UTC y vigencia), `src/lib/image-upload.ts` (detección por firma real PNG/JPEG/WebP, dimensiones máximas 4096 px, máximo 2 MB, rechazo de SVG y bytes falsos), `src/lib/logo-url.ts` (bucket `logos`, validación de ruta por barbería y URL pública).
- Permisos: acciones `marca.editar` y `avisos.gestionar` en `src/server/permissions.ts`, permitidas solo al dueño. `src/server/storage.ts` encapsula Supabase Storage con `import "server-only"`, lee `SUPABASE_SERVICE_ROLE_KEY` solo en servidor y se inyecta como interfaz `StorageLogo`.
- Acciones de servidor en `src/server/actions/marca.ts` (actualizar marca, subir logo con nombre generado `<barberiaId>/<uuid>.<ext>` y borrado del logo anterior solo si la ruta pertenece a la barbería, quitar logo) y `src/server/actions/avisos.ts` (crear, actualizar, alternar activo, eliminar con Zod, filtro de tenant y fechas en zona horaria de la barbería). Consultas `listAvisosPanel` y `listAvisosVigentes` en `src/server/queries/avisos.ts`.
- Panel: `/panel/marca` con formulario de logo (vista previa, subir y quitar), paleta y selector de color con aviso de contraste bajo, contador de descripción e Instagram; `/panel/avisos` con alta, edición, activación/desactivación y eliminación con confirmación en dos pasos. Ambas con Suspense, `loading.tsx` y esqueletos, y agregadas a la navegación (barra lateral y "Más" móvil) solo para dueños.
- Página pública: cabecera con logo (`next/image` fijo con `unoptimized`) o iniciales, descripción y enlace de Instagram; color de acento aplicado solo con variables CSS inline en `PublicShell` (respaldo azul por defecto). `PublicNotices` muestra los avisos activos y vigentes arriba de la reserva, con estilo más prominente para `importante`, sin bloquearla. Confirmación y cancelación reciben los campos de marca mediante `PublicCita`.
- Configuración: `next.config.ts` con `experimental.serverActions.bodySizeLimit: "3mb"` y `images.remotePatterns` derivado de `NEXT_PUBLIC_SUPABASE_URL`; `SUPABASE_SERVICE_ROLE_KEY` documentada en `.env.example`.
- Pruebas nuevas en `tests/marca-avisos.test.ts` (24 pruebas): normalización y aislamiento de marca, validación de color/contraste/Instagram/descripción, firmas y límites de imágenes, nombres generados, reemplazo borra el anterior y fallos de Storage simulados, protección de rutas de logo ajenas, CRUD y aislamiento de avisos, solo dueño (`NO_AUTORIZADO`), fechas locales en `America/Mexico_City` y `America/Tijuana`, vigencias en límites exactos, orden de importantes, `moduloActivo` y PK compuesta de módulos. Se actualizaron `tests/permissions.test.ts` y `tests/navigation.test.ts`.

**Pruebas:** 33 archivos y **389 pruebas passing** (365 previas + 24 nuevas).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin errores.
- `pnpm lint`: `$ eslint` sin errores ni advertencias.
- `pnpm test --run`: 33 archivos, **389 pruebas passing**.
- `pnpm build`: compila correctamente; 23 páginas generadas; `/panel/marca` y `/panel/avisos` quedan como Partial Prerender; sin `Blocking Route`.
- Fuga de secretos: `git grep SUPABASE_SERVICE_ROLE_KEY` solo encuentra `.env.example` (placeholder); en `.next/static` no aparece la variable ni `service_role`. `.env.local` no tenía la variable definida al verificar.

**SQL exacto para Supabase (pegar en el SQL Editor; Supabase sigue en 0007):**

```sql
CREATE TYPE "public"."aviso_tipo" AS ENUM('info', 'importante');
CREATE TABLE "avisos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"tipo" "aviso_tipo" DEFAULT 'info' NOT NULL,
	"inicio_at" timestamp with time zone,
	"fin_at" timestamp with time zone,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "avisos_texto_longitud" CHECK (char_length("avisos"."texto") BETWEEN 1 AND 200),
	CONSTRAINT "avisos_fin_despues_inicio" CHECK ("avisos"."fin_at" IS NULL OR "avisos"."inicio_at" IS NULL OR "avisos"."fin_at" > "avisos"."inicio_at")
);
CREATE TABLE "barberia_modulos" (
	"barberia_id" uuid NOT NULL,
	"modulo" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "barberia_modulos_pk" PRIMARY KEY("barberia_id","modulo"),
	CONSTRAINT "barberia_modulos_modulo_longitud" CHECK (char_length("barberia_modulos"."modulo") BETWEEN 1 AND 60)
);
ALTER TABLE "barberias" ADD COLUMN "logo_path" text;
ALTER TABLE "barberias" ADD COLUMN "color_acento" text;
ALTER TABLE "barberias" ADD COLUMN "descripcion" text;
ALTER TABLE "barberias" ADD COLUMN "instagram" text;
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "barberia_modulos" ADD CONSTRAINT "barberia_modulos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "avisos_barberia_id_idx" ON "avisos" USING btree ("barberia_id");
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_color_acento_hex" CHECK ("barberias"."color_acento" IS NULL OR "barberias"."color_acento" ~ '^#[0-9A-Fa-f]{6}$');
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_descripcion_longitud" CHECK ("barberias"."descripcion" IS NULL OR char_length("barberias"."descripcion") <= 280);
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_instagram_longitud" CHECK ("barberias"."instagram" IS NULL OR char_length("barberias"."instagram") <= 200);
ALTER TABLE "avisos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "barberia_modulos" ENABLE ROW LEVEL SECURITY;
```

**Commit(s):** `275b25e` (esquema, lógica, panel, página pública y pruebas) y el commit de esta bitácora.

**Pendientes o deuda:** pegar el SQL anterior en Supabase y crear el bucket público `logos` en Supabase Storage; definir `SUPABASE_SERVICE_ROLE_KEY` en `.env.local` y en el entorno de despliegue. No se implementaron lealtad, precios temporales ni módulos nuevos activos. Falta validar visualmente el panel y la página pública con una barbería real y un logo subido a Storage.

---

## Guardado unificado con barra de cambios en `/panel/marca`

**Fecha:** 2026-12-22

**Qué se pidió:** Convertir todo `/panel/marca` (logo, color, descripción e Instagram) en un solo borrador con barra fija de acciones, detección de cambios normalizada, vista previa local del logo, guardado ordenado sin perder el borrador ante errores, confirmación de salida en pantalla y bloqueo de navegación con cambios pendientes. Crear un componente reutilizable (`FormularioConBarra`/`useBorrador`/`BarraGuardado`) para Servicios, Ajustes y Perfil, separar la pantalla en tarjetas con más aire y agregar pruebas puras sin tocar la lógica de negocio ni la seguridad de la subida.

**Qué se hizo y cómo:**

- `src/lib/borrador.ts`: helpers puros de normalización (`normalizarEspacios`, `normalizarHexBorrador`), estado de la barra (`estadoBarraGuardado`), confirmación de salida (`requiereConfirmacionSalida`, `estadoConfirmacionSalida`, `resultadoDecisionSalida`) y ejecución ordenada de pasos (`ejecutarPasosEnOrden`), que se detiene en el primer fallo.
- `src/lib/marca-borrador.ts`: borrador inicial, comparador `sonIgualesMarca` (logo pendiente o quitar logo cuentan como cambio; hex sin distinguir mayúsculas; textos con espacios colapsados), prevalidación con las funciones puras existentes y `guardarMarcaBorrador`. Estrategia: prevalidar campos, ejecutar primero el logo (subir el último archivo o quitar el actual) y solo si tiene éxito guardar color/descripción/Instagram. Si falla el logo, no se llama a `actualizarMarcaAction`; si el logo ya se aplicó y fallan los campos, se actualiza solo el logo guardado y se conservan las ediciones para reintentar.
- `src/app/panel/_components/formulario-con-barra.tsx`: `useBorrador`, `BarraGuardado` y `FormularioConBarra` genéricos. La barra fija muestra solo `Regresar` sin cambios y agrega `Guardar cambios` con animación `barra-accion` (desactivada con `prefers-reduced-motion`) cuando hay cambios; muestra `Guardando...` y se deshabilita mientras envía; al terminar muestra confirmación y deja el nuevo estado guardado como referencia. En móvil queda sobre la navegación inferior con `env(safe-area-inset-bottom)` y deja espacio inferior en el contenido.
- `src/app/_components/unsaved-changes.tsx`: `UnsavedChangesProvider` y `useUnsavedChanges`. Registra el borrador activo, intercepta `beforeunload` y el botón/gesto de regresar con una entrada centinela del historial, y muestra el diálogo en pantalla `¿Seguro que quieres regresar? Se perderán los cambios no guardados` con `Seguir editando` y `Descartar cambios` (sin `alert`/`confirm`). `NavLink` consulta el contexto para cubrir barra lateral, barra inferior y "Más"; `Regresar` usa la misma confirmación y sin cambios navega directo. El proveedor se monta en `PanelShell`.
- `src/app/panel/marca/marca-form.tsx`: un solo formulario en cuatro tarjetas con aire (`Logo`, `Color de acento`, `Descripción`, `Redes`), vista previa del logo con `URL.createObjectURL` revocada al cambiar o desmontar, selección de archivo solo local hasta `Guardar cambios`, `Quitar logo` como eliminación pendiente (con opción de conservar) y errores del servidor mostrados en el campo correspondiente conservando el borrador. Se eliminaron los botones por sección y se reutilizan sin cambios `subirLogoAction`, `quitarLogoAction` y `actualizarMarcaAction`.
- `src/app/globals.css`: animación `bar-action-in`/`.barra-accion` y su desactivación en `prefers-reduced-motion`.
- `src/app/panel/_components/skeletons.tsx`: `MarcaSkeleton` con la forma de las cuatro tarjetas nuevas.
- `docs/guia-visual.md`: se documenta el uso de `FormularioConBarra`, `useBorrador`, `BarraGuardado` y `UnsavedChangesProvider` para las próximas pantallas. `docs/decisiones.md`: se registra la estrategia de guardado ordenado y el manejo de fallos parciales.

**Tabla de cambios en `/panel/marca`:**

| Área | Antes | Ahora |
| --- | --- | --- |
| Guardado | Botones "Subir logo", "Quitar logo" y "Guardar marca" por sección | Un solo borrador y barra fija con `Regresar` y `Guardar cambios` |
| Cambios | Sin detección global | Comparación por valor con hex normalizado y espacios colapsados; volver al inicio queda sin cambios |
| Logo | Se subía o quitaba al instante | Vista previa local; archivo o eliminación se aplican solo al guardar; solo cuenta el último archivo |
| Errores | Por sección y con estado local | Error en el campo; si falla el logo no se guardan los campos y se conserva el borrador |
| Salida | Navegación directa | Diálogo en pantalla con cambios; `beforeunload`, enlaces del menú y botón atrás interceptados |
| Diseño | Secciones apiladas y apretadas | Cuatro tarjetas separadas con `space-y-6`, títulos claros, controles de 44 px y logo `size-28 sm:size-32` |
| Pruebas | Sin pruebas del borrador | 16 pruebas puras en `tests/marca-borrador.test.ts` |

**Decisiones relevantes:** `docs/decisiones.md`, sección "Guardado unificado con borrador y barra fija en `/panel/marca`". Se prioriza no escribir campos si el logo falla y no perder el borrador ante fallos parciales; no hay rollback del logo porque Storage y la base no comparten transacción.

**Pruebas:** `tests/marca-borrador.test.ts` con 16 pruebas nuevas: detección de cambios (revertir, hex, espacios, logo pendiente, quitar logo), estado de la barra y confirmación de salida, y orden/errores del guardado (prevalidación, logo antes que campos, último archivo, logo falla sin tocar campos, quitar logo, fallo de campos tras logo y sin cambios). Total del proyecto: 34 archivos y **405 pruebas passing** (389 previas + 16 nuevas).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin salida ni errores.
- `pnpm lint`: `$ eslint` sin salida ni errores.
- `pnpm test`: 34 archivos, **405 pruebas passing** en 87.24 s, con PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: compila correctamente; 23 páginas generadas, `/panel/marca` queda como Partial Prerender y no aparece `Blocking Route`.
- Se conservaron `Suspense` y `await connection()` en el panel; no se tocaron permisos, validaciones ni la seguridad de la subida del logo.

**Commit(s):** `9dc57b5` (código, guía y decisiones) y el commit de esta bitácora.

**Pendientes o deuda:** aplicar el mismo patrón a Servicios, Ajustes y Perfil cuando el usuario lo indique, sin reescribir la barra. Validar visualmente la barra fija y el diálogo de salida en móvil real.

---

## Navegación móvil: drawer lateral agrupado

**Fecha:** 2026-12-22

**Qué se pidió:** Reemplazar la hoja "Más opciones" del panel en móvil por un botón ☰ que abra un drawer lateral agrupado, dejar la barra inferior con Inicio, Agenda, Servicios y Horarios (según el rol), compartir los mismos grupos con el sidebar de escritorio desde una sola definición en `src/lib/navigation.ts`, respetar la confirmación de cambios sin guardar y animar la apertura/cierre sin tocar lógica, permisos ni acciones.

**Qué se hizo y cómo:**

- `src/lib/navigation.ts`: `panelNavGroups(esDueno)` define una sola vez los grupos Operación (Agenda, Servicios, Barberos, Horarios), Tu negocio (Marca, Avisos, Ajustes) y Cuenta (Perfil), filtrando por rol y omitiendo grupos vacíos; `panelInicioItem(esDueno)` expone Inicio por separado. La barra móvil conserva `panelMobileNav` (dueño: Inicio, Agenda, Servicios, Horarios; barbero: Inicio, Agenda, Horarios).
- `src/app/panel/_components/panel-nav-sections.tsx`: renderiza los grupos con iconos Lucide, `min-h-11` (44 px), resaltado del ítem activo mediante `NavLink` y "Salir" dentro de Cuenta. Lo reutilizan el sidebar de escritorio y el drawer móvil.
- `src/app/panel/_components/panel-nav-icons.ts`: mapa único de iconos Lucide para ítems y grupos.
- `src/app/panel/_components/panel-mobile-drawer.tsx`: botón ☰ (`aria-label`) en la cabecera móvil y drawer construido con el primitivo `Dialog` de `radix-ui` (sin dependencias ni `sheet` nuevos). Aporta overlay atenuado, `role="dialog"`, `aria-modal`, `aria-label`, cierre al tocar fuera, con la X o con Escape, foco atrapado y devuelto, y bloqueo del scroll del fondo vía Radix. El encabezado muestra logo (`logoPublicUrl`) o iniciales, nombre de la barbería y correo; el pie muestra el enlace público con `CopyLinkButton`. Los enlaces usan `NavLink`, que consulta `useUnsavedChanges`: con cambios pendientes abre el diálogo y solo ejecuta `onNavigate` (cierre del drawer) si se confirma; si se cancela, el drawer sigue abierto.
- `src/app/panel/_components/panel-shell.tsx`: se retiró `MobileMore` del panel; el sidebar de escritorio usa `panelInicioItem` + `PanelNavSections` con los mismos grupos. La barra inferior queda sin "Más" y conserva estado activo y la barra de progreso de `NavigationFeedback`.
- `src/app/panel/_lib/panel-guard.tsx`: pasa `barberiaLogoUrl={logoPublicUrl(barberia.logoPath)}` al cascarón.
- `src/app/globals.css`: animaciones CSS `drawer-in`/`drawer-out` (220/180 ms) y overlay `overlay-in`/`overlay-out` (180/160 ms) con easing `cubic-bezier(0.22, 1, 0.36, 1)`; `prefers-reduced-motion` las desactiva. Se conservaron Suspense y `await connection()` sin cambios.
- `tests/navigation.test.ts`: 5 pruebas nuevas de grupos e ítems por rol, Inicio para ambos, cobertura sin duplicados entre Inicio/grupos/ítems y ausencia de claves, rutas o ítems repetidos en la barra móvil.

**Decisiones relevantes:** `docs/decisiones.md`, sección "Navegación móvil con drawer lateral agrupado". Una sola fuente de navegación en `navigation.ts`; visibilidad decidida en servidor con `esDueno(context)` de `permissions.ts` sin comparaciones de rol en la UI; drawer con Radix Dialog reutilizando tokens y componentes existentes.

**Pruebas:** 34 archivos y **410 pruebas passing** (405 previas + 5 nuevas).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin salida ni errores.
- `pnpm lint`: `$ eslint` sin salida ni errores.
- `pnpm test --run`: 34 archivos, **410 pruebas passing** en 82.66 s, con PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: `✓ Compiled successfully in 1246ms`; 23/23 páginas generadas; todas las rutas del panel quedan como Partial Prerender (`◐`) y no aparece "Blocking Route".

**Commit(s):** `101e31a` (código, pruebas, guía y decisiones) y el commit de esta bitácora.

**Pendientes o deuda:** validar el drawer y las animaciones en móviles reales (Safari iOS/Android) y revisar si el panel de administración debe recibir el mismo patrón de drawer lateral.

---

## Títulos de grupo en la navegación

**Fecha:** 2026-12-22

**Qué se pidió:** Distinguir los títulos de grupo (Operación, Tu negocio, Cuenta) de las opciones del menú en el drawer móvil y el sidebar de escritorio: quitar su icono, aplicar una etiqueta de sección de 11 px en mayúsculas con `tracking-widest` y tono atenuado, alinear el título al borde del contenedor, dar más aire arriba de cada título y separar los grupos con un `border-t` sutil, marcar el grupo con `role="group"` y `aria-labelledby` sobre un `<h3>`, compartir el mismo componente y documentar el patrón en `docs/guia-visual.md`.

**Qué se hizo y cómo:**

- `src/app/panel/_components/panel-nav-sections.tsx`: nuevo `PanelNavGroupTitle` interno que renderiza un `<h3>` no interactivo con `pb-1.5 text-[11px] font-medium tracking-widest text-muted-foreground/70 uppercase select-none`, sin icono, fondo, hover, cursor, foco ni transición. Cada grupo es `<section role="group" aria-labelledby={headingId}>`; el `id` se genera con `useId()` para evitar colisiones entre drawer y sidebar. El primer grupo no lleva separador y los siguientes usan `mt-4 border-t border-border/60 pt-4` (16 px de aire arriba del título). Las opciones conservan `min-h-11 px-3 rounded-xl`, iconos y resaltado activo.
- `src/app/panel/_components/panel-nav-icons.ts`: se retiró `PANEL_GROUP_ICONS` y los iconos que solo usaba (`Store`); `PANEL_ICONS` sigue siendo el mapa único de iconos de opciones.
- `docs/guia-visual.md`: se documentó el patrón de títulos de grupo bajo la navegación.
- Drawer móvil y sidebar de escritorio siguen usando el mismo `PanelNavSections` y los grupos de `panelNavGroups` en `src/lib/navigation.ts`; no se tocaron rutas, permisos, lógica ni `Suspense`/`await connection()`.

**Pruebas:** 34 archivos y **410 pruebas passing** (sin pruebas nuevas; todas las previas siguen pasando).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin salida ni errores.
- `pnpm lint`: `$ eslint` sin salida ni errores.
- `pnpm test --run`: 34 archivos, **410 pruebas passing** en 92.00 s, con PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: `✓ Compiled successfully in 1536ms`; 23/23 páginas generadas; todas las rutas del panel quedan como Partial Prerender (`◐`) y no aparece "Blocking Route".

**Commit(s):** `88bf1fe` (títulos de grupo, iconos y guía visual) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente la jerarquía de títulos en móvil y escritorio reales.

---

## Componentes base: selects, calendarios y alertas con diseño propio

**Fecha:** 2026-12-22

**Qué se pidió:** Reemplazar todos los `<select>` nativos por un `Select` propio sobre shadcn/Radix (tema oscuro, 44 px, teclado accesible); reemplazar los inputs de fecha/hora por `DatePicker` (Popover + `react-day-picker`, español desde lunes, hoy en la zona de la barbería vía `src/lib/time.ts`) y `TimePicker` por paso de agenda; crear `ConfirmDialog` sobre `AlertDialog` y usarlo en todas las confirmaciones existentes; instalar Sonner con el tema del panel sin tapar barra inferior ni barra de guardado; respetar `prefers-reduced-motion`, foco visible y `aria-*`; justificar dependencias en `docs/decisiones.md`, documentar en `docs/guia-visual.md`, pruebas puras nuevas sin romper las 410 previas, y commit + push. Solo presentación: sin cambios de lógica, permisos, acciones, `Suspense` ni `await connection()`.

**Qué se hizo y cómo:**

- Búsqueda antes/después con `git grep` en `src`: `<select` bajó de 9 líneas a 0; `type="date"|type="time"` (en PowerShell se ejecutó como `git grep -n -E 'type=.date.|type=.time.' -- src`) bajó de 13 a 0; `window.confirm` bajó de 4 a 0, sin `alert()` residual.
- `Select`: nuevo primitivo Radix en `src/components/ui/select.tsx` (vía el paquete `radix-ui` ya presente, sin dependencia nueva). Trigger e ítems `min-h-11`, `ChevronDown`, activo con `bg-brand-muted` y marca, contenido con `panel-theme` al portalizarse. Como Radix no admite valores vacíos, los "todos/ninguno" usan centinelas (`__todos`, `__ninguno`) mapeados a `""`/`undefined` en cada sitio; con `name`, el valor viaja en el formulario y `disabled` lo omite igual que el nativo (verificado en el fuente del BubbleInput de Radix). En `/admin` los filtros GET se aislaron en el cliente `FiltroSelect`.
- `DatePicker` (`src/components/ui/date-picker.tsx`): Popover en escritorio y hoja inferior (Dialog) en móvil (<640 px), `react-day-picker` en español con `weekStartsOn={1}`, seleccionado en `brand`, hoy marcado y fuera de `[desde, hasta]` deshabilitado, botones "Hoy" y "Limpiar" opcionales. Exige la prop `hoy` calculada en servidor con `utcToLocal(new Date(), timezone)`; el componente nunca usa la fecha del navegador y solo convierte cadenas "YYYY-MM-DD" al mediodía UTC. `TimePicker` (`src/components/ui/time-picker.tsx`): rejilla Popover de horas alineadas al paso, con `role="listbox"`. La lógica pura vive en `src/lib/pickers.ts` (`esFechaValida`, `fechaTextoAFechaUtc`/`fechaUtcATexto`, `hoyEnZonaHoraria`, `rangoFechas`, `esFechaEnRango`, `generarHorasPorPaso`) y el paso resuelto por barbero se calcula en servidor con `resolverParametrosBarbero` (mapa `pasoPorBarbero` en Agenda e Inicio).
- `ConfirmDialog` (`src/app/_components/confirm-dialog.tsx`) sobre `AlertDialog` de Radix: variantes `peligro`/`aviso`/`exito`/`info` con icono en círculo de token, botones de 44 px con carga (`aria-busy`, spinner), cierre decidido por el resultado de `onConfirm` (`false` deja el diálogo abierto tras un error). Cableado en: cancelar cita del panel y pública, eliminar aviso, archivar servicio y barbero, suspender/reactivar barbería (lista y detalle admin), borrar nota, desligar barbero, quitar logo en Marca y salida con cambios sin guardar (`cerrarAlConfirmar={false}` en `UnsavedChangesProvider`). Quitar un bloqueo no tenía confirmación previa y no se le agregó una.
- Toasts: `AppToaster` (Sonner, tema oscuro) montado una vez dentro de `.panel-theme` en `PanelShell`, `AdminShell` y `PublicShell`; en móvil con `mobileOffset` inferior `calc(env(safe-area-inset-bottom) + 8rem)` para no tapar barra inferior ni barra de guardado (en escritorio, `offset` inferior de 5.5rem). Se usa en guardados (borrador de Marca vía `useBorrador`, ajustes, barbero, servicios, perfil, asignación, aviso, horarios, admin/nueva), copiados (enlaces en panel, admin y pública) y errores de acciones en los componentes migrados, conservando los mensajes de campo `role="alert"`.
- `src/app/globals.css`: animaciones `dialog-in/out` (propiedad `scale`, sin tocar el `transform` de Radix) para select/popover/alert-dialog, variables e iconos de Sonner por tipo con tokens `status-*`/`brand`, y desactivación de las animaciones nuevas con `prefers-reduced-motion`.
- Dependencias nuevas en `package.json`: `sonner@^2.0.8` y `react-day-picker@^10.0.3`, justificadas en `docs/decisiones.md`; componentes documentados en `docs/guia-visual.md` (sección "Controles base").

**Tabla de pantallas que cambiaron:**

| Pantalla | Selects | Fecha/hora | Confirmación / toast |
| --- | --- | --- | --- |
| `/panel/agenda` (barra, cita manual, detalle, bloqueo) | Barbero (barra, bloqueo, manual, reprogramar) | Fecha de barra y reprogramación; hora manual/reprogramación/bloqueo por paso resuelto | Cancelar cita con `ConfirmDialog`; éxito/error de crear, bloquear, reprogramar y quitar bloqueo con toast |
| `/panel` (Inicio) | Hereda el de nueva cita | Hereda fecha/hora de nueva cita (`hoy` = `fechaHoy` del resumen) | Guardado/copiado con toast |
| `/panel/horarios` | Copiar de otro barbero | Inicio/fin en rejilla por el paso del editor | Guardar con toast (éxito y aviso de citas fuera de horario) |
| `/panel/barberos` | Paso de agenda | — | Archivar con `ConfirmDialog`; desligar con `ConfirmDialog`; copiar/revocar/guardar con toast |
| `/panel/servicios` | — | — | Archivar con `ConfirmDialog`; guardar con toast |
| `/panel/ajustes` | Paso de agenda | — | Guardar con toast |
| `/panel/avisos` | Tipo | Inicio/fin opcionales con `DatePicker` (hoy de la barbería) | Eliminar con `ConfirmDialog`; crear/editar con toast |
| `/panel/marca` | — | — | Quitar logo con `ConfirmDialog`; guardado del borrador con toast |
| `/panel/perfil` | — | — | Guardar con toast |
| `/admin` | Filtros estado/plan/vencimiento (`FiltroSelect`) | — | Suspender/reactivar con `ConfirmDialog`; invitación y copiado con toast |
| `/admin/barberias/[id]` | Plan y estado de pago | Vencimiento con `DatePicker` (hoy en la zona de esa barbería) | Suspender/reactivar y borrar nota con `ConfirmDialog`; plan/pago/notas con toast |
| `/admin/nueva` | — | — | Crear y copiar enlace con toast |
| `/cancelar/[token]` | — | — | Confirmación con `ConfirmDialog` (centrada); resultado con toast |
| Cascarones (`PanelShell`, `AdminShell`, `PublicShell`) | — | — | Monta `AppToaster` una vez por página |
| `/[slug]` reserva y raíz `/` | Sin cambios (sin selects ni fechas nativas) | Sin cambios | Solo heredan el `AppToaster` de `PublicShell` |

**Decisiones relevantes:** `docs/decisiones.md`, sección "Componentes base: selects, calendarios y alertas con diseño propio". `hoy` siempre lo calcula el servidor con `src/lib/time.ts` y llega como prop; centinelas de `Select` para el valor vacío; contrato de cierre de `ConfirmDialog` con `false`/`cerrarAlConfirmar`; offsets de Sonner sobre ambas barras.

**Pruebas:** `tests/pickers.test.ts` con 14 pruebas nuevas: validez de calendario (incluido 29/02 y 30/02), ida y vuelta texto↔mediodía UTC, "hoy" por zona (`America/Mexico_City`, `Pacific/Auckland`, DST de `America/New_York`), rangos inclusivos cruzando año bisiesto, `esFechaEnRango` con extremos abiertos y rejillas de 15/30 min con rango `[desde, hasta]` y pasos inválidos. Total del proyecto: 35 archivos y **424 pruebas passing** (las 410 previas siguen pasando).

**Verificación:**

- `git grep -n '<select' -- src` (después): sin resultados. `git grep -n -E 'type=.date.|type=.time.' -- src` (después): sin resultados. `git grep -n -E 'window\.confirm|window\.alert' -- src` (después): sin resultados. Sin `@ts-ignore` ni `any` nuevos (`git grep` de `ts-ignore|ts-expect-error|: any|as any` sin resultados; los literales `"any"` de barbero son previos).
- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 35 passed (35)` · `Tests 424 passed (424)` · `Duration 102.98s`, contra PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: `✓ Compiled successfully in 2.7s`; TypeScript en 7.0 s; 23/23 páginas generadas; panel y admin como Partial Prerender (`◐`), sin "Blocking Route".
- Smoke con `pnpm exec next start -p 3100`: `/` 200, `/login` 200, `/panel` 307 (a login sin sesión); el servidor se detuvo al terminar. Se conservaron `Suspense` + `await connection()` (sin cambios en el diff) y no se tocaron lógica, permisos ni acciones; solo sale como prop de presentación el `hoy`/paso ya calculados en servidor.

**Commit(s):** `a8e1919` (código, pruebas, guía y decisiones) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente los selectores, el calendario y la hoja inferior en móvil real (`matchMedia` <640px) y Safari iOS; confirmar con una sesión admin real que los filtros GET de `/admin` viajan con el campo oculto de Radix (el componente cliente está verificado por tipo y por el fuente de Radix, no con credenciales en el CLI).

---

## Guardado unificado en Ajustes, Perfil y Servicios

**Fecha:** 2026-12-22

**Qué se pidió:** Llevar el patrón de Marca (`FormularioConBarra`, `useBorrador`, `BarraGuardado`, `UnsavedChangesProvider`) a Ajustes y Perfil como pantallas completas, y a cada servicio como edición en hoja/diálogo con el mismo patrón; el alta de servicio conserva su flujo con botón propio y los interruptores activar/desactivar/archivar siguen inmediatos con toast y confirmación donde aplique. Mantener los avisos existentes (p. ej. `horariosDesalineados`), pruebas puras de comparación por formulario (revertir = sin cambios, normalización de números y espacios) sin romper las previas, y commit + push con bitácora. Solo presentación e interacción: sin cambios de validaciones, permisos, acciones, `Suspense` ni `await connection()`.

**Qué se hizo y cómo:**

- Ajustes (`/panel/ajustes`) y Perfil (`/panel/perfil`) se reescribieron como borrador único con `FormularioConBarra` (destino de regreso `/panel`): un solo botón de guardado —el de la barra fija, visible solo con diferencias reales—, `Regresar`/`beforeunload`/botón atrás y enlaces del panel confirmados por `UnsavedChangesProvider` con `ConfirmDialog`, y toasts de éxito/error del propio `useBorrador`. Se retiraron los botones de envío propios y los efectos locales de toast con `useActionState`.
- Servicios: la edición por tarjeta dejó el `<details>` inline y ahora es `ServicioEditarDialog` (`src/app/panel/servicios/servicio-editar-dialog.tsx`), un `Dialog` por servicio con `useBorrador` y `BarraGuardado variante="estatica"` (etiqueta "Cerrar"): "Guardar cambios" solo aparece con diferencias, guardar con éxito cierra el diálogo, y cerrar con cambios (X, Escape, clic fuera o "Cerrar") abre `ConfirmDialog` con los textos puros de `estadoConfirmacionSalida`. El alta sigue siendo el formulario de la tarjeta "Nuevo servicio" con su botón "Agregar servicio". Activar/desactivar (`alternarServicioAction`) y archivar/restaurar quedan como acciones inmediatas en la tarjeta, con toast y la confirmación de archivar ya existente. El aviso de `horariosDesalineados` de Barberos no se tocó: sigue en pantalla (`role="status"`) y con toast `warning`.
- Lógica pura nueva, mismo patrón que `marca-borrador.ts`: `src/lib/ajustes-borrador.ts`, `src/lib/perfil-borrador.ts` y `src/lib/servicio-borrador.ts`, cada uno con su borrador inicial, comparador y `guardar*Borrador` que no llama a la acción cuando no hay diferencias reales. Normalización: textos con espacios colapsados, teléfono sin separadores en Ajustes, números por valor con `normalizarNumeroBorrador` nuevo en `src/lib/borrador.ts` ("015" = "15") y precio de servicio en centavos enteros. Revertir todos los campos al valor guardado deja la pantalla sin cambios (la barra oculta "Guardar cambios" y el proveedor no bloquea).
- `BarraGuardado` ganó dos props opcionales sin alterar el comportamiento por defecto: `variante` ("fija" por defecto; "estatica" para diálogos, sin posicionamiento fijo) y `etiquetaRegresar` (por defecto "Regresar"). Las acciones de servidor no cambiaron: cada borrador arma el mismo `FormData` de antes y llama a `actualizarAjustesAction`, `actualizarPerfilAction` o `actualizarServicioAction`; la validación definitiva sigue en servidor.

**Tabla de qué cambió por pantalla:**

| Pantalla | Antes | Ahora |
| --- | --- | --- |
| `/panel/ajustes` | `useActionState` con botón "Guardar ajustes" siempre visible | Borrador único con barra fija: "Guardar cambios" solo con diferencias, salir confirma, un solo guardado |
| `/panel/perfil` | `useActionState` con botón "Guardar" siempre visible | Borrador único con barra fija igual que Marca; nombre con espacios normalizados |
| `/panel/servicios` (alta) | Formulario "Nuevo servicio" con botón "Agregar servicio" | Sin cambio de flujo (sigue con botón propio) |
| `/panel/servicios` (edición) | Formulario inline en `<details>` con botón "Guardar cambios" siempre visible | Diálogo por servicio con borrador, barra estática ("Cerrar" / "Guardar cambios" solo con diferencias) y confirmación al cerrar con cambios |
| `/panel/servicios` (activar/archivar) | Acciones inmediatas con toast y confirmación al archivar | Sin cambio |
| `/panel/barberos` (`horariosDesalineados`) | Aviso en pantalla + toast `warning` al guardar | Sin cambio (aviso conservado) |
| `/panel/marca` | Borrador con barra fija | Sin cambio; comparte la barra extendida con variante estática |

**Decisiones relevantes:** `docs/decisiones.md`, sección "Guardado unificado en Ajustes, Perfil y Servicios". Comparadores puros por formulario con normalización de espacios/teléfono/números/precio en centavos; diálogo de Servicios con barra estática reutilizando `useBorrador`; acciones de servidor intactas vía el mismo `FormData`.

**Pruebas:** `tests/borradores-formularios.test.ts` con 14 pruebas nuevas: `normalizarNumeroBorrador`, igualdad/reversión sin cambios y normalización de espacios, teléfono y números en Ajustes, nombre en Perfil, precio en centavos y revertir en Servicios, y que `guardar*Ajustes/Perfil/ServicioBorrador` no llama a la acción sin diferencias (ni cuando el borrador solo cambia el formato) y sí una vez con cambios, propagando el error. Total del proyecto: 36 archivos y **438 pruebas passing** (las 424 previas siguen pasando).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 36 passed (36)` · `Tests 438 passed (438)` · `Duration 84.63s`, contra PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: `✓ Compiled successfully in 506ms`; 23/23 páginas generadas; `/panel/ajustes`, `/panel/perfil` y `/panel/servicios` como Partial Prerender (`◐`), sin "Blocking Route" (un primer smoke falló por lanzar el servidor durante un build truncado; tras reconstruir completo, `next start -p 3100` respondió `/` 200, `/login` 200 y `/panel/servicios` 307 sin sesión).
- Sin cambios en `src/server` ni en las acciones de Ajustes/Perfil/Servicios (`git diff --name-only` sobre esas rutas, vacío); `Suspense` + `await connection()` intactos.

**Commit(s):** `6b08fd5` (código, pruebas, guía y decisiones) y el commit de esta bitácora.

**Pendientes o deuda:** validar en navegador real el diálogo de edición de servicio (apertura, cierre con cambios y guardado) y la barra fija de Ajustes/Perfil en móvil; el registro de cambios sin guardar convive con varios diálogos montados en la lista de Servicios (solo se registra el editor con cambios), y conviene confirmarlo con una sesión real de dueño.

---

## Fase D: Promociones y tarjeta de lealtad (módulo opcional)

**Fecha:** 2026-12-22

**Qué se pidió:** Módulo opcional de lealtad apagado por defecto y rechazado en servidor si está apagado: esquema Drizzle con cinco tablas y RLS sin políticas (sin tocar Supabase ni correr `db:migrate` contra él; SQL exacto para pegar), lógica pura probada (sellar idempotente al completar, revertir con/sin canje, canje transaccional con bloqueo y concurrencia 2 = 1, meta cambiada, servicios seleccionados), interfaz en `/panel/promociones` solo dueño con guardado unificado y vista previa en vivo (`TarjetaLealtad`), progreso y canje en la agenda, tarjeta en la confirmación pública y ruta privada `/tarjeta/[token]`, y pruebas de aislamiento, permisos, token y admin sin datos de clientes. Sin puntos por monto, perfiles con login de cliente, recordatorios ni despliegue.

**Qué se hizo y cómo:**

- Esquema `src/db/schema/lealtad.ts` y migración `0009_nervous_bastion.sql`: `lealtad_config` (una por barbería), `lealtad_servicios`, `lealtad_sellos` (`cita_id` UNIQUE, `canje_id` nullable), `lealtad_canjes` (`cita_id` UNIQUE y snapshot del premio y totales) y `lealtad_tarjetas_acceso` (hash único por barbería/cliente), con FKs compuestas `(id, barberia_id)`, checks de meta/premio/color/icono y RLS habilitado sin políticas en las cinco tablas. La migración también crea `servicios_id_barberia_unique` y `citas_id_barberia_unique` (los índices van antes que las FK en el SQL). Sin backfill: ninguna barbería existente tiene filas hasta que el dueño guarda o activa.
- Permisos `lealtad.configurar` (solo dueño), `lealtad.sellar` y `lealtad.canjear` (dueño y barbero propio) en `src/server/permissions.ts`; `barberiaId` y `rol` solo salen de `getSessionContext()`. La puerta del módulo (`getLealtadConfigActiva`) exige configuración activa **y** fila activa en `barberia_modulos` (`lealtad`): con cualquiera apagada el servidor responde `LEALTAD_APAGADA` y nada aparece en público ni en agenda.
- Sellar dentro de la transacción de `marcarEstadoCita`: al completar se inserta el sello si el módulo está activo y algún servicio de la cita cuenta (idempotente por `cita_id`); al revertir de `completada` a `confirmada` se borra el sello no canjeado o se rechaza con `LEALTAD_YA_CANJEADO` abortando la transacción. El mensaje del panel anuncia "Sello de lealtad agregado" cuando se inserta.
- Canje (`canjearPremioLealtad`) en una transacción con la fila del cliente bloqueada: revalida puerta y `confirmada` de la cita premiada, toma exactamente `metaCortes` sellos sin canjear (los más antiguos), registra el canje con snapshot, marca los sellos y deja la cita en el total premiado (0 gratis; porcentaje redondeado a centavos). La puerta se lee fuera de la transacción de reserva para que un entorno sin la migración aplicada no rompa reservar ni agendar.
- Token privado: al reservar con el módulo activo, `createBookingRecord` rota el acceso de la tarjeta (`randomBytes(32)`, solo hash en BD) y devuelve el texto claro una vez; la acción pública lo guarda en cookie `httpOnly` (`cut_tarjeta_token`) y la confirmación muestra la tarjeta y el enlace `/tarjeta/[token]` con botón copiar (solo si el hash de la cookie coincide). `/tarjeta/[token]` busca exclusivamente por hash y muestra mensaje genérico si no sirve. Nunca por teléfono ni nombre.
- Interfaz: `/panel/promociones` en el grupo Tu negocio (`promociones` solo dueño en `src/lib/navigation.ts`). Apagada: tarjeta explicativa con vista previa y botón "Activar tarjeta" (crea la configuración por defecto meta 10 / 10%). Encendida: `FormularioConBarra` con interruptor, meta 5/8/10/15/`Otro`, premio servicio gratis o descuento %, servicios que cuentan, color e icono, y `TarjetaLealtad` en vivo. La agenda muestra el progreso del cliente en el detalle de cita y, si está listo, "Tarjeta completa: canjear premio" con `ConfirmDialog` (variante éxito). La página de reserva no cambió.

**Pruebas:** `tests/lealtad.test.ts` (19) y `tests/lealtad-pura.test.ts` (6), contra `cut_test`: configuración solo dueño y validaciones, módulo apagado (nada sella, canje rechazado, apagar/reactivar conserva datos), sellado idempotente, revertir con y sin canje, solo servicios seleccionados, canje exacto con descuento (total correcto), servicio gratis a 0, concurrencia (dos canjes simultáneos con sellos para uno = 1 ok en `Promise.all`, y misma cita = 1 ok), meta cambiada sin alterar históricos, aislamiento entre barberías (cita ajena `NO_ENCONTRADO`), token en claro nunca en BD y token ajeno sin revelar nada, sin acceso al reservar sin módulo, y resumen/detalle admin sin nombre/teléfono/sellos de clientes. Total del proyecto: 38 archivos y **463 pruebas passing** (las 438 previas siguen pasando; se actualizaron las expectativas de navegación y la matriz de permisos con el ítem y los permisos nuevos).

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 38 passed (38)` · `Tests 463 passed (463)` · `Duration 111.43s` (tras un ajuste de robustez pre-migración, nueva corrida: `Duration 138.33s`, mismos 463), contra PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: `✓ Compiled successfully in 2.6s`; TypeScript en 11.0 s; 25/25 páginas generadas; `/panel/promociones` y `/tarjeta/[token]` como Partial Prerender (`◐`), sin "Blocking Route".
- Smoke con `next start -p 3100`: `/` 200, `/login` 200, `/panel/promociones` 307 sin sesión. El primer intento a `/tarjeta/[token]` evidenció que la app local apunta a Supabase (sin la 0009); tras blindar las lecturas públicas con el mensaje genérico, la misma ruta responde 200 sin errores en el log. `pnpm db:migrate` se aplicó solo en local (`cut`); **Supabase sigue en la migración 0008**.

**SQL exacto para Supabase (pegar en el SQL Editor; es el contenido de `0009_nervous_bastion.sql` sin los comentarios `statement-breakpoint`):**

```sql
CREATE TYPE "public"."lealtad_premio_tipo" AS ENUM('servicio_gratis', 'descuento_porcentaje');
CREATE TYPE "public"."lealtad_servicios_cuentan" AS ENUM('todos', 'seleccionados');
CREATE TABLE "lealtad_canjes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cita_id" uuid NOT NULL,
	"canjeado_por" uuid NOT NULL,
	"sellos_usados" integer NOT NULL,
	"premio_tipo" "lealtad_premio_tipo" NOT NULL,
	"premio_porcentaje" integer,
	"premio_servicio_id" uuid,
	"premio_servicio_nombre" text,
	"premio_texto" text,
	"total_antes_centavos" integer NOT NULL,
	"total_despues_centavos" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_canjes_sellos_usados_positivos" CHECK ("lealtad_canjes"."sellos_usados" > 0),
	CONSTRAINT "lealtad_canjes_totales_no_negativos" CHECK ("lealtad_canjes"."total_antes_centavos" >= 0 AND "lealtad_canjes"."total_despues_centavos" >= 0)
);
CREATE TABLE "lealtad_config" (
	"barberia_id" uuid PRIMARY KEY NOT NULL,
	"activa" boolean DEFAULT false NOT NULL,
	"meta_cortes" integer NOT NULL,
	"premio_tipo" "lealtad_premio_tipo" NOT NULL,
	"premio_servicio_id" uuid,
	"premio_porcentaje" integer,
	"premio_texto" text,
	"servicios_cuentan" "lealtad_servicios_cuentan" DEFAULT 'todos' NOT NULL,
	"color_tarjeta" text NOT NULL,
	"icono_sello" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_config_meta_rango" CHECK ("lealtad_config"."meta_cortes" >= 2 AND "lealtad_config"."meta_cortes" <= 50),
	CONSTRAINT "lealtad_config_premio_coherente" CHECK (("lealtad_config"."premio_tipo" = 'servicio_gratis' AND "lealtad_config"."premio_servicio_id" IS NOT NULL AND "lealtad_config"."premio_porcentaje" IS NULL) OR ("lealtad_config"."premio_tipo" = 'descuento_porcentaje' AND "lealtad_config"."premio_porcentaje" IS NOT NULL AND "lealtad_config"."premio_servicio_id" IS NULL)),
	CONSTRAINT "lealtad_config_porcentaje_rango" CHECK ("lealtad_config"."premio_porcentaje" IS NULL OR ("lealtad_config"."premio_porcentaje" >= 1 AND "lealtad_config"."premio_porcentaje" <= 100)),
	CONSTRAINT "lealtad_config_premio_texto_longitud" CHECK ("lealtad_config"."premio_texto" IS NULL OR char_length("lealtad_config"."premio_texto") <= 80),
	CONSTRAINT "lealtad_config_color_hex" CHECK ("lealtad_config"."color_tarjeta" ~ '^#[0-9A-Fa-f]{6}$'),
	CONSTRAINT "lealtad_config_icono_lista" CHECK ("lealtad_config"."icono_sello" IN ('tijeras', 'estrella', 'corona', 'destellos', 'premio', 'ticket'))
);
CREATE TABLE "lealtad_sellos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cita_id" uuid NOT NULL,
	"canje_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "lealtad_servicios" (
	"barberia_id" uuid NOT NULL,
	"servicio_id" uuid NOT NULL,
	CONSTRAINT "lealtad_servicios_pk" PRIMARY KEY("barberia_id","servicio_id")
);
CREATE TABLE "lealtad_tarjetas_acceso" (
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_tarjetas_acceso_pk" PRIMARY KEY("barberia_id","cliente_id")
);
CREATE UNIQUE INDEX "lealtad_canjes_cita_unique" ON "lealtad_canjes" USING btree ("cita_id");
CREATE UNIQUE INDEX "lealtad_canjes_id_barberia_unique" ON "lealtad_canjes" USING btree ("id","barberia_id");
CREATE INDEX "lealtad_canjes_barberia_cliente_idx" ON "lealtad_canjes" USING btree ("barberia_id","cliente_id");
CREATE UNIQUE INDEX "lealtad_sellos_cita_unique" ON "lealtad_sellos" USING btree ("cita_id");
CREATE UNIQUE INDEX "lealtad_sellos_id_barberia_unique" ON "lealtad_sellos" USING btree ("id","barberia_id");
CREATE INDEX "lealtad_sellos_barberia_cliente_idx" ON "lealtad_sellos" USING btree ("barberia_id","cliente_id");
CREATE INDEX "lealtad_sellos_canje_idx" ON "lealtad_sellos" USING btree ("canje_id");
CREATE UNIQUE INDEX "lealtad_tarjetas_acceso_token_unique" ON "lealtad_tarjetas_acceso" USING btree ("token_hash");
CREATE UNIQUE INDEX "servicios_id_barberia_unique" ON "servicios" USING btree ("id","barberia_id");
CREATE UNIQUE INDEX "citas_id_barberia_unique" ON "citas" USING btree ("id","barberia_id");
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_cita_barberia_fk" FOREIGN KEY ("cita_id","barberia_id") REFERENCES "public"."citas"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_canjeado_por_fk" FOREIGN KEY ("canjeado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_config" ADD CONSTRAINT "lealtad_config_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_config" ADD CONSTRAINT "lealtad_config_premio_servicio_fk" FOREIGN KEY ("premio_servicio_id","barberia_id") REFERENCES "public"."servicios"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_cita_barberia_fk" FOREIGN KEY ("cita_id","barberia_id") REFERENCES "public"."citas"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_canje_barberia_fk" FOREIGN KEY ("canje_id","barberia_id") REFERENCES "public"."lealtad_canjes"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_config_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."lealtad_config"("barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_servicio_fk" FOREIGN KEY ("servicio_id","barberia_id") REFERENCES "public"."servicios"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_tarjetas_acceso" ADD CONSTRAINT "lealtad_tarjetas_acceso_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_tarjetas_acceso" ADD CONSTRAINT "lealtad_tarjetas_acceso_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "lealtad_config" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lealtad_servicios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lealtad_sellos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lealtad_canjes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lealtad_tarjetas_acceso" ENABLE ROW LEVEL SECURITY;
```

**Commit(s):** `07c70ea` (esquema, lógica, interfaz y pruebas) y el commit de esta bitácora.

**Pendientes o deuda:** pegar el SQL anterior en Supabase (sigue en la migración 0008) antes de activar el módulo en producción; validar en navegador real la pantalla de Promociones con guardado unificado, el canje desde la agenda y la tarjeta pública en móvil. No se implementaron puntos por monto, login de cliente, recordatorios ni reportes de canjes en admin (solo se verificó que ninguna consulta admin expone tarjetas ni datos de clientes).

---

## Ajuste del encabezado del DatePicker

**Fecha:** 2026-12-22

**Qué se pidió:** Encabezado del calendario en una sola fila centrada (anterior, "Mes Año", siguiente con `gap-2`), flechas de 36px con icono de 16px y hover sutil, botón cerrar (X) aislado en la esquina superior derecha sin solaparse (hoja móvil y popover de escritorio), foco inicial al abrir en el día seleccionado (o hoy) con anillo solo `focus-visible`, margen inferior del pie con `env(safe-area-inset-bottom)`, mismo cambio en cualquier otro selector de fecha desde el componente compartido, y verificación completa con commit + push. Solo presentación: sin cambiar lógica ni la zona horaria de las fechas.

**Qué se hizo y cómo:**

- Todo el cambio vive en el único calendario de la app, `src/components/ui/date-picker.tsx` (`git grep` de `DayPicker`/`react-day-picker` en `src` solo encuentra ese archivo; no hay otro selector de fecha ni `<input type="date">` restante). Los `classNames` de `react-day-picker` ahora arman una sola fila: `month_caption` flex centrado con `gap-2` y `pr-11`, `nav` con `contents` para que las flechas participen como ítems flex ordenados (`order-1` anterior, `order-2` título, `order-3` siguiente), botones `size-9` (36px) redondos con `[&_svg]:size-4` (16px), hover `bg-accent` y foco solo `focus-visible`.
- Cerrar aislado: en escritorio se agregó un `PopoverClose` propio (botón circular de 36px, `absolute top-2 right-2`, icono `X` de 16px) dentro del popover (`relative`); en móvil, el cierre integrado del `DialogContent` de la hoja inferior se reposiciona y estila con variantes directas (`[&>button]:top-3/right-3/size-9/rounded-full/hover:bg-accent`, foco solo visible). El `pr-11` del encabezado deja libre la esquina para que ni flechas ni título se solapen con la X en ningún modo.
- Foco inicial: `onOpenAutoFocus` en popover y hoja intercepta el foco automático y enfoca el botón del día `td[data-selected]` (o `td[data-today]`, o el primer día habilitado) con `preventScroll`; ya no cae en la primera flecha. El anillo sigue siendo solo `focus-visible`, así que abrir con toque o clic no lo muestra y abrir con teclado sí. No se usa el `autoFocus` interno de DayPicker porque prioriza hoy sobre el seleccionado.
- Pie: la fila "Hoy"/"Limpiar" suma `pb-[env(safe-area-inset-bottom)]` (la hoja móvil ya traía el margen inferior del sistema en su contenedor), para que no quede bajo controles flotantes ni la barra del sistema. La zona horaria no cambió: `hoy` sigue llegando como prop calculada en servidor con `src/lib/time.ts` y el calendario sigue en UTC al mediodía.
- `docs/guia-visual.md`: el bullet de `DatePicker` documenta la fila centrada, la X aislada, el foco inicial y el margen inferior.

**Pruebas:** sin pruebas nuevas (cambio de presentación sobre un componente sin cobertura de render; la lógica pura de fechas no se tocó). La suite previa pasa completa.

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 38 passed (38)` · `Tests 463 passed (463)` · `Duration 113.93s`, contra PostgreSQL de pruebas `localhost:5433/cut_test`.
- `pnpm build`: compila correctamente; 25/25 páginas; `/panel/promociones` y `/tarjeta/[token]` como Partial Prerender (`◐`), sin "Blocking Route".
- Solo presentación: el diff toca únicamente `src/components/ui/date-picker.tsx` y `docs/guia-visual.md`; sin cambios de lógica, zona horaria, permisos ni acciones.

**Commit(s):** `2c94bbb` (encabezado, cierre, foco y margen del pie) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente el encabezado, la X y el foco inicial en navegador real (escritorio y móvil Safari iOS/Android); el comportamiento de `focus-visible` tras apertura táctil vs. teclado depende del navegador y aquí se apoya en la heurística estándar del navegador.

---

## Corrección del encabezado del DatePicker (captura del usuario)

**Fecha:** 2026-12-23

**Qué se reportó:** En la captura, el título "Diciembre 2026" se veía solo y centrado, pero las flechas aparecían apiladas abajo a la izquierda, fuera del encabezado, en vez de la fila anterior/título/siguiente pedida.

**Causa:** En `react-day-picker` v10 el `Nav` clásico no vive dentro del caption del mes, sino como hermano del mes dentro de `Months`; al aplicarle `display: contents` con `order`, sus botones cayeron como ítems flex-column de `Months` y quedaron debajo de la rejilla.

**Qué se hizo y cómo:**

- `src/components/ui/date-picker.tsx`: se activa `navLayout="around"` de DayPicker, que sí renderiza el botón anterior y el siguiente dentro de cada `Month`. El mes pasa a una rejilla de cuatro columnas (`2.25rem 1fr 2.25rem 2.75rem`): anterior en la columna 1, título ("Mes Año") centrado en la 2, siguiente en la 3 (todos en la fila 1, `gap-x-2`), la última columna queda de reserva para la X aislada, y la rejilla de días ocupa `col-span-full` en la fila 2. `month_caption` usa `contents` para que solo el `CaptionLabel` sea el ítem del título. Se mantienen las flechas de 36px con icono de 16px, el foco inicial al día seleccionado/hoy, el pie con `env(safe-area-inset-bottom)` y sin tocar lógica ni zona horaria.
- Verificación de la estructura contra el fuente instalado de la librería (`DayPicker.js`: con `navLayout="around"` el botón anterior va antes del caption y el siguiente después, dentro del `Month`) y del CSS generado en el build (la regla del día seleccionado `[&>button]:bg-brand` está presente en el chunk CSS).

**Pruebas:** sin cambios de lógica; la suite previa pasa completa.

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 38 passed (38)` · `Tests 463 passed (463)` · `Duration 125.88s`.
- `pnpm build`: compila correctamente; las rutas del panel y `/tarjeta/[token]` quedan como Partial Prerender (`◐`), sin "Blocking Route".

**Commit(s):** `8bf01b1` (corrección del encabezado) y el commit de esta bitácora.

**Pendientes o deuda:** revalidar visualmente con la captura del usuario en navegador real (la corrección se apoya en la estructura DOM verificada de la librería y en el CSS generado, sin sesión autenticada en el CLI para abrir el selector).

---

## Rediseño visual de `/panel/promociones`

**Fecha:** 2026-12-23

**Qué se pidió:** Reestructurar `/panel/promociones` mobile-first (390px) sin tocar lógica, acciones, validaciones ni permisos: encabezado con fila de módulos en tarjetas ("Tarjeta de lealtad" activa y "Precios temporales" atenuada "Próximamente"), estado apagado en una sola tarjeta hero con icono de regalo con halo, tres pasos y vista previa dentro del hero como ejemplo inclinado, estado activo con interruptor "Tarjeta activa" con confirmación al apagar ("Tus datos se conservan"), vista previa en vivo arriba/sticky, formulario en tarjetas (meta en chips, premio conmutado, servicios con casillas propias, apariencia con paleta e iconos en rejilla), barra de guardado unificada sin tapar la inferior, y mejora de `TarjetaLealtad` (20px, degradado sutil, brillo, sellos grandes con transición, premio destacado, barra de progreso, variantes vacía/progreso/completa, `prefers-reduced-motion`). Toasts nunca tapados por la barra inferior, esqueletos con la forma real y objetivos de 44px.

**Qué se hizo y cómo:**

- Encabezado: se conserva `PanelPageHeader` ("Promociones" + subtítulo de una línea) y debajo va `ModulosFila` en `promociones-form.tsx`: tarjeta de lealtad con insignia de estado (`aria-current="page"`) y tarjeta "Precios temporales" atenuada (`opacity-60`, insignia "Próximamente", `aria-disabled`), lista para sumar módulos sin rediseñar.
- Apagada: un solo hero — regalo grande con halo (`blur` de acento tras el círculo), título "Premia a tus clientes frecuentes", una línea de texto, tres pasos con icono (Scissors "Sellan en cada corte", Flag "Completan la meta", Gift "Canjean su premio"), botón principal "Activar tarjeta" (misma acción inmediata de Fase D) y, dentro del hero, la vista previa con la etiqueta "Así la verán tus clientes", `-rotate-1` y sombra como ejemplo.
- Activa: encabezado de sección propio con el interruptor "Tarjeta activa"; apagarlo abre `ConfirmDialog` (variante aviso, "Tus datos se conservan…") y solo cambia el borrador: el apagado surte efecto al `Guardar cambios` de la barra unificada. La vista previa va arriba del formulario en móvil y `sticky` a la derecha en escritorio (dos columnas `>=768px`). Formularios por tarjeta: Meta en chips grandes `aria-pressed` (5/8/10/15/Otro con campo numérico 2–50 y ayuda), Premio con conmutador `radiogroup`/`radio` de dos opciones y campos según elección (servicio con `Select` compartido o % numérico), Servicios que cuentan con conmutador "Todos"/"Seleccionados" y casillas propias (`role="checkbox"`, caja con marca, fila de 44px), Apariencia con paleta en círculos (anillo en el elegido) e iconos de sello en rejilla dibujados con el icono real. Todo reutiliza `FormularioConBarra`/`BarraGuardado`, `Select`, `ConfirmDialog` y toasts existentes, con ayuda breve bajo cada campo.
- `TarjetaLealtad`: radio de 20px, degradado `color → color-mix(color 45%, #0b0c0e)` con brillo radial superior, sellos de 44/48px con `transition-all` (el último con `sello-pop`), premio final con borde de acento blanco y regalo en círculo, barra de progreso fina (`role="progressbar"`), pastilla "X de N" legible, variante vacía ("Aún sin sellos…"), en progreso y completa ("¡Premio listo!" con destello discreto `premio-destello`). Ambas animaciones se desactivan con `prefers-reduced-motion`. Acepta `className` (el hero la inclina).
- Toasts: el desplazamiento móvil global de Sonner sube a `env(safe-area-inset-bottom) + 8.75rem`, para que ningún toast quede bajo la barra inferior ni la barra de guardado en esta pantalla. `PromocionesSkeleton` imita la forma real (módulos + tarjeta + tarjetas de formulario).

**Tabla de qué cambió:**

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Encabezado | Solo título/descripción de página | Fila de módulos: Lealtad (con estado) + Precios temporales "Próximamente" |
| Apagada | Tarjeta explicativa + tarjeta de ejemplo separada | Hero único (halo, 3 pasos, Activar) con la vista previa dentro, inclinada y etiquetada como ejemplo |
| Apagar | Interruptor en la primera tarjeta, efecto al guardar | Encabezado "Tarjeta activa" con `ConfirmDialog` ("Tus datos se conservan") antes de cambiar el borrador |
| Meta | `Select` 5/8/10/15/Otro | Chips grandes `aria-pressed`; "Otro" revela campo 2–50 con ayuda |
| Premio | `Select` de tipo + campos condicionales | Conmutador de dos opciones con campos según elección y ayudas |
| Servicios que cuentan | `Select` + checkboxes nativos | Conmutador Todos/Seleccionados + casillas propias `role="checkbox"` |
| Apariencia | Paleta + `Select` de icono | Círculos con anillo + rejilla de iconos reales |
| Vista previa | A la derecha, plegable en móvil | Arriba en móvil (siempre visible); sticky a la derecha en escritorio |
| `TarjetaLealtad` | 16px de radio, degradado a negro, sellos 40/44px | 20px, degradado sutil con brillo, sellos 44/48px con transición, barra de progreso, premio destacado, variantes y destello |
| Toasts en móvil | `8rem + safe-area` | `8.75rem + safe-area` (nunca bajo barra inferior ni de guardado) |

**Decisiones relevantes:** `docs/decisiones.md`, sección "Rediseño visual de `/panel/promociones`". Sin cambios de lógica, acciones, validaciones ni permisos; el borrador, comparadores y guardado de Fase D quedan intactos.

**Pruebas:** sin pruebas nuevas (solo presentación). La suite previa pasa completa.

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` con salida limpia, `TC:0`.
- `pnpm lint`: `$ eslint` con salida limpia, `LINT:0`.
- `pnpm test --run`: `Test Files 38 passed (38)` · `Tests 463 passed (463)` · `Duration 139.42s`, contra PostgreSQL de pruebas `localhost:5433/cut_test` (Docker no estaba corriendo al inicio: se levantó Docker Desktop y `cut-db` antes de la corrida).
- `pnpm build`: compila correctamente; `/panel/promociones` y `/tarjeta/[token]` como Partial Prerender (`◐`), sin "Blocking Route"; `next-env.d.ts` restaurado (artefacto de build, no se commitea).

**Commit(s):** `7d3b5fe` (rediseño, tarjeta, toasts, guía y decisiones) y el commit de esta bitácora.

**Pendientes o deuda:** validar visualmente la pantalla a 390px y en escritorio real (hero inclinado, sticky de la vista previa y confirmación al apagar) con sesión de dueño, no ejercitable desde el CLI.

---

## README del repo para visitantes y reclutadores

**Fecha:** 2026-12-29

**Qué se pidió:** Dejar listo `README.md` para que las empresas que vean el CV entren al repo y entiendan de qué trata el proyecto. El README anterior solo listaba comandos sueltos, sin describir el producto.

**Qué se hizo y cómo:**

- Se leyó el estado actual de `docs/bitacora.md`, `docs/decisiones.md` y `docs/guia-visual.md`, más `package.json`, `.env.example` y `scripts/seed.ts`, para documentar solo funciones, rutas y comandos reales (sin demo pública desplegada, sin capturas y sin datos de contacto inventados).
- `README.md` reescrito en español con: problema que resuelve; funcionalidades por rol (cliente en `/[slug]`, dueño y barbero en `/panel/*`, plataforma en `/admin/*`); garantías técnicas con evidencia en el código (aislamiento multi-tenant por `getSessionContext()` + `tenant.ts` + FKs compuestas + RLS, constraint de exclusión anti-traslape, disponibilidad en 7 consultas con núcleo único en `src/server/bookings/core.ts`, motor puro en `src/lib/availability/`, dinero en centavos, `timestamptz` solo vía `src/lib/time.ts`, tokens con hash SHA-256 e invitaciones transaccionales, `DATABASE_URL` validada y saneada); stack con versiones reales de `package.json`; tabla de rutas; ejecución local con la demo `/demo` del seed y el bootstrap de Supabase/`pnpm admin:crear` para panel y admin; tabla de variables de entorno; estructura del repo; proceso de trabajo con enlaces a bitácora, decisiones, guía visual y mockups; y sección honesta de estado y limitaciones conocidas (sin recordatorios automáticos, rate limiting en memoria, invitaciones por enlace, migración `0009` pendiente de pegar en Supabase).
- Comentario HTML invisible al inicio del README como recordatorio para agregar URL de demo y capturas cuando existan.

**Decisiones relevantes:** ninguna de arquitectura (solo documentación). Se evitó afirmar un número de pruebas en el README para que no envejezca; la verificación de esta tarea quedó registrada aquí.

**Pruebas:** sin pruebas nuevas (solo documentación). `git grep -E "@ts-ignore|: any|as any" -- src tests` sin resultados, que respalda lo afirmado en el README.

**Verificación:**

- `pnpm typecheck`: `$ tsc --noEmit` sin salida, `TYPECHECK_EXIT:0`.
- `pnpm lint`: `$ eslint` sin salida, `LINT_EXIT:0`.
- `pnpm test --run`: `Test Files 38 passed (38)` · `Tests 463 passed (463)` · `Duration 150.27s`, contra PostgreSQL de pruebas `localhost:5433/cut_test` (Docker Desktop se levantó y `cut-db` quedó `healthy` en el puerto 5433).
- `pnpm build`: compila correctamente; 25/25 páginas generadas; panel, admin y rutas públicas como Partial Prerender (`◐`), sin "Blocking Route".
- `git status`: solo cambian `README.md` y esta bitácora; sin artefactos de build (`next-env.d.ts` intacto).

**Commit(s):** el de esta documentación (README + bitácora).

**Pendientes o deuda:** al desplegar, agregar la URL pública de demo y capturas de la reserva y del panel donde quedó marcado el comentario HTML inicial; sumar un contacto (correo/LinkedIn) cuando el usuario lo indique. No se modificó código, lógica, permisos ni interfaz.
