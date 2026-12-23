# Decisiones de arquitectura - Prompt 0 (Cimientos)

## Estado actual (2026-12-04)

### Typecheck
- `pnpm typecheck` pasa con 0 errores.
- Correcciones aplicadas: `layout.tsx` tipado con `React.ReactNode`, `button.tsx` usa `asChild` + `Slot` correctamente, `src/lib/utils.ts` creado con `cn()`, dependencias `clsx`, `tailwind-merge` y `@radix-ui/react-slot` instaladas.
- Esquema Drizzle con imports limpios; se eliminó el archivo duplicado `schema cita_servicios.ts`.

### Base de datos y migraciones
- **PostgreSQL 16**: `docker-compose.yml` usa `postgres:16-alpine` (la imagen `postgres:16` local quedó corrupta en el content store de Docker). Contenedor `cut-db`, puerto host **5433** (`5433:5432`), volumen `pg_data` y healthcheck con `pg_isready`.
- **Configuración Drizzle**: `drizzle.config.ts` en la raíz, dialect `postgresql`, schema `./src/db/schema/index.ts`, out `./src/db/migrations`, credenciales desde `DATABASE_URL` cargada con `dotenv` desde `.env.local`.
- **Scripts**: `db:generate`, `db:migrate` y `db:studio` usan `drizzle-kit`; `db:migrate` ejecuta `drizzle-kit migrate`.
- **Migraciones**:
  - `0000_flippant_masked_marvel.sql`: creación de las 11 tablas.
  - `0001_anti_doble_reserva.sql`: `btree_gist`, constraint `citas_sin_traslape` y `ENABLE ROW LEVEL SECURITY` en las 11 tablas.
  - `0002_misty_rick_jones.sql`: índice único `clientes_barberia_telefono_unique` sobre `(barberia_id, telefono_e164)`.
  - `0003_pale_blazing_skull.sql`: auditoría de constraints e integridad multi-tenant.
- **Fechas**: todas las columnas de fecha/hora usan `timestamp with time zone` (`withTimezone: true`). Obligatorio para que `tstzrange(inicio, fin, '[)')` sea `IMMUTABLE` y pueda usarse en la constraint de exclusión.
- **Constraint anti-traslape**: `EXCLUDE USING gist (barbero_id WITH =, (tstzrange(inicio, fin, '[)')) WITH &&) WHERE (estado IN ('confirmada','completada'))`.
- **Aplicación**: `pnpm db:migrate` aplicado sobre base vacía; 4 registros en `drizzle.__drizzle_migrations`.

### Auditoría del esquema (migración 0003)
- **Uniques**: `barberias.slug`, `usuarios.email`, `membresias(barberia_id, usuario_id)`, `citas.token_hash`, `clientes(barberia_id, telefono_e164)`, `clientes(id, barberia_id)` y `barberos(id, barberia_id)`.
- **Checks**: `citas_fin_despues_inicio`, `bloqueos_fin_despues_inicio`, `horarios_hora_fin_despues_inicio`.
- **PK compuesta**: `barbero_servicios_pk (barbero_id, servicio_id)`.
- **Índices por tenant**: `barberos_barberia_id_idx`, `servicios_barberia_id_idx`, `horarios_trabajo_barberia_id_idx`, `bloqueos_barberia_id_idx`, `citas_barberia_id_idx`; en `membresias` y `clientes` el índice único compuesto empieza por `barberia_id`. `barbero_servicios` y `cita_servicios` no tienen `barberia_id`; se indexaron sus FKs (`servicio_id`, `cita_id`).
- **Integridad multi-tenant en `citas`**:
  - `citas_barberia_fk`: `(barberia_id) -> barberias(id)`.
  - `citas_barbero_barberia_fk`: `(barbero_id, barberia_id) -> barberos(id, barberia_id)`.
  - `citas_cliente_barberia_fk`: `(cliente_id, barberia_id) -> clientes(id, barberia_id)`.
  - Esto impide una cita de la barbería A con un barbero o cliente de la barbería B.

### Pruebas de integración
- **Base de test separada**: `cut_test`, recreada y migrada automáticamente por `tests/global-setup.ts` (globalSetup de Vitest). Se eliminan conexiones activas, se hace `DROP DATABASE IF EXISTS` y `CREATE DATABASE` en cada corrida.
- **Aislamiento**: `TRUNCATE ... RESTART IDENTITY CASCADE` de las 11 tablas en `beforeEach`.
- **Pool**: `tests/helpers/test-db.ts` crea `postgres(testDatabaseUrl(), { max: 10 })`. La prueba de concurrencia ejecuta 5 inserts simultáneos y verifica 5 `pg_backend_pid()` distintos.
- **Casos implementados** (15, todos passing):
  1. Borde exacto permitido.
  2. Traslape del mismo barbero falla con `citas_sin_traslape` (`23P01`).
  3. Cita cancelada libera el hueco.
  4. Barberos distintos en el mismo horario permitido.
  5. Concurrencia: 5 inserciones al mismo hueco; exactamente 1 éxito y 4 fallos.
  6. Unicidad de teléfono por barbería (`23505`).
  7. Cita con barbero de otra barbería falla por FK compuesta (`23503`).
  8. Cita con cliente de otra barbería falla por FK compuesta (`23503`).
  9. `citas.fin <= inicio` falla por check (`23514`).
  10. `bloqueos.fin <= inicio` falla por check (`23514`).
  11. `horarios_trabajo.hora_fin <= hora_inicio` falla por check (`23514`).
  12. `citas.token_hash` duplicado falla (`23505`).
  13. `membresias(barberia_id, usuario_id)` duplicada falla (`23505`).
  14. `barbero_servicios` duplicado falla por PK compuesta (`23505`).
  15. Las 5 inserciones concurrentes usan 5 conexiones distintas del pool.
- **Configuración**: `vitest.config.mts` con `globalSetup`, `environment: node`, timeouts e `include: tests/**/*.test.ts`.

### Zona horaria
- `src/lib/time.ts` reescrito usando `date-fns-tz` (datos IANA reales). Se eliminaron offsets fijos y reglas manuales de horario de verano.
- API: `localToUtc(fecha: "YYYY-MM-DD", hora: "HH:mm", zona): Date` y `utcToLocal(instante: Date, zona): { fecha, hora }`.
- `America/Mexico_City` es UTC-6 todo el año desde 2022 (verificado enero y julio 2026).
- Casos verificados: 23:30 local -> 05:30 UTC del día siguiente; 18:30 local -> 00:30 UTC del día siguiente; 00:30 local en zona UTC+ -> día anterior en UTC; `America/New_York` maneja DST en marzo y noviembre 2026.

### Pruebas de teléfono
- 13 pruebas en `tests/utils.test.ts`.
- Se separaron los formatos `55 1234 5678` y `(55) 1234-5678` que antes estaban agrupados en un solo caso, y se agregaron casos de letras, longitud incorrecta y letras mezcladas con dígitos.
- Cobertura: `33 1234 5678`, `(33) 1234-5678`, `+52 33 1234 5678`, `+521 33 1234 5678`, `044...`, inválidos, vacío, letras y longitud incorrecta.

### Evidencia verificada
- 11 tablas en `public` (tanto `cut` como `cut_test`).
- Extensión `btree_gist` instalada.
- Constraint `citas_sin_traslape` presente.
- `relrowsecurity = true` en las 11 tablas.
- `\d` confirma uniques, checks, PK compuesta, índices y FKs compuestas de la migración 0003.
- `pnpm test`: 2 archivos, **37 pruebas passing** (13 phone + 9 zona horaria + 15 integración).
- `pnpm lint`: 0 errores, 0 warnings.

### Nota operativa
- El host tenía el disco C: lleno (~18 MB libres), lo que provocó errores de I/O en Docker (`input/output error`). Se limpió la caché de npm (`npm cache clean --force`, ~25 GB liberados) y se reinició Docker Desktop para recuperar el daemon.
- Los contenedores `mlb-*` no fueron tocados durante esta etapa; `cut-db` se movió a 5433 para no interferir con el puerto 5432 de `mlb-postgres`.

## Prompt 1 - Motor de disponibilidad

### Limpieza
- `.env.local` ya no está trackeado; `.gitignore` ignora `.env*` excepto `.env.example`.
- Las pruebas multi-tenant de `citas` (barbero y cliente de otra barbería) ya estaban presentes desde el Prompt 0 y siguen pasando.

### Contrato y defaults
- `getAvailableSlots` es pura: recibe `now` inyectado y no accede a base de datos, reloj ni variables globales.
- `stepMin`, `bufferMin`, `minLeadMin` y `maxAdvanceDays` son opcionales en el tipo y usan defaults 15, 0, 60 y 30 respectivamente. Se validan con Zod; una entrada inválida lanza `ZodError` (no devuelve `[]` en silencio).
- Fechas `YYYY-MM-DD` y horas `HH:mm` se validan también como fechas reales (rechaza, por ejemplo, `2026-02-30`).
- Todos los intervalos son semiabiertos `[inicio, fin)`: tocar el borde no es traslape.

### Reglas implementadas
- Slots desde el inicio de cada intervalo de trabajo, avanzando de `stepMin` en `stepMin`.
- El slot ocupa `[t, t + duración + buffer)`; el servicio debe caber en el intervalo, pero el buffer puede sobresalir del fin.
- Se excluyen traslapes con bloqueos y citas; se exige `t >= now + minLead`; la fecha local debe estar entre hoy y hoy + `maxAdvanceDays`.
- Fecha pasada -> `[]`; sin horarios -> `[]`; servicio más largo que el intervalo -> `[]`.
- Conversión local->UTC exclusivamente con `localToUtc`; las sumas de minutos se hacen sobre milisegundos UTC. Sin offsets manuales.

### Interpretación del buffer (ambigüedad resuelta)
- El contrato indica que el `end` de las citas existentes ya incluye buffer. Por tanto, el buffer del input se aplica al slot candidato (después del servicio), no se vuelve a sumar a las citas existentes.
- Consecuencia: un slot que empieza exactamente al terminar una cita es válido; el buffer restringe slots anteriores que se acercarían a una cita posterior y puede sobresalir del fin del intervalo.

### Cualquier barbero
- `getAvailableSlotsForBarbers` une slots por instante; `barberIds` se ordena por `order` y, para empates, por id (orden estable).
- `pickBarber` asume que `barberIds` viene ordenado por `order`; elige el menor conteo y en empate conserva el primero (menor `order`). Sin barberos -> `null`.
- Ambas funciones son puras y no mutan sus inputs.

### Pruebas
- `tests/availability.test.ts`: 21 pruebas, incluyendo día normal, descansos, bloqueos, citas, borde exacto, traslape de 1 minuto, buffer, servicio largo, minLead, fecha pasada, anticipación máxima, sin horarios, México enero/julio, New York DST marzo 2026, validación, inmutabilidad, cualquier barbero y propiedad aleatoria con semilla fija `20260115` (200 escenarios).
- Total del proyecto: 58 pruebas passing (37 previas + 21 nuevas).
- `pnpm typecheck` y `pnpm lint` sin errores.

### Alcance
- No se agregaron consultas a base de datos, creación de reservas, auth ni pantallas.

## Prompt 2 - Capa de servidor (consultas, reservas y cancelación)

### Estructura
- `src/server/db.ts`: tipo `Database` sobre `PostgresJsDatabase<typeof schema>`.
- `src/server/tenant.ts`: `tenantFilter(barberiaId, columna, condición?)` combina el filtro de tenant con `AND`.
- `src/server/validation.ts`: esquemas Zod de fecha calendario, UUID, ISO UTC y zona IANA.
- `src/server/tokens.ts`: token de 32 bytes en base64url y hash SHA-256.
- `src/server/queries/`: barberías, catálogo, datos del día y disponibilidad.
- `src/server/actions/`: creación de reserva y cancelación por token o por negocio.
- `scripts/seed.ts` (`pnpm db:seed`): seed idempotente de una barbería demo.
- `tests/helpers/server-fixtures.ts`: barberías A/B, barberos, servicios, overrides y horarios.
- `tests/server.test.ts`: 27 pruebas de integración contra `cut_test`.

### Consultas
- Todas las consultas de negocio reciben la conexión y filtran por `barberiaId` con `tenantFilter`; no hay `barberiaId` hardcodeado.
- `getBarberiaBySlug` solo devuelve barberías activas; `getBarberiaById` se usa para el tenant ya resuelto.
- `listServicios` y `listBarberos` excluyen `activo = false` y `archivedAt` distinto de null, y ordenan por `orden` y nombre.
- `getServicioForBarber` valida que barbero y servicio pertenezcan a la barbería y aplica `duracionMinOverride` / `precioCentavosOverride`.
- `getDayData` combina horarios del barbero y globales (`barberoId` null), deduplica intervalos y trae bloqueos y citas `confirmada`/`completada` que tocan el día local `[inicio, fin)`. La conversión local->UTC usa exclusivamente `localToUtc`.
- `getAvailability` valida la entrada con Zod y usa la configuración de la barbería (`pasoAgendaMin`, `bufferMin`, `antelacionMinMin`, `anticipacionMaxDias`). Tiene dos sobrecargas: barbero concreto devuelve `Date[]`; `"any"` devuelve `AvailableSlot[]` con `barberIds` ordenados por `orden`. Lanza error ante barbería, servicio o barbero inexistente.

### Reservas
- `createBooking` valida datos, normaliza el teléfono mexicano, verifica que el inicio esté disponible y crea la cita en una transacción.
- El token se genera con 32 bytes aleatorios (base64url); en base de datos solo se guarda `sha256(token)`.
- El cliente se hace upsert por `(barberiaId, telefonoE164)`, actualizando el nombre.
- Se permite un máximo de 3 citas futuras `confirmada` por cliente y barbería (`LIMITE_CITAS`).
- La cita guarda el total y el snapshot del servicio en `cita_servicios` (nombre, duración y precio efectivos).
- Con `"any"`, se prueban los barberos candidatos en orden; si la constraint de exclusión rechaza el hueco (`23P01`), se intenta el siguiente y finalmente se devuelve `SLOT_TOMADO`. La constraint `citas_sin_traslape` sigue siendo la garantía final ante concurrencia.
- `fin` incluye el `bufferMin` de la barbería, consistente con la interpretación del Prompt 1.

### Cancelación
- `cancelBookingByToken` busca por hash del token, valida estado y respeta `horasLimiteCancelacion`; marca `cancelada_cliente`.
- `cancelBookingByBusiness` filtra por `barberiaId`, no aplica plazo (lo decide el negocio) y marca `cancelada_negocio`.
- Estados no cancelables: ya cancelada, completada, `no_asistio` o cualquier estado distinto de `confirmada`.
- Ambas actualizaciones incluyen `estado = 'confirmada'` en el `WHERE` para evitar dobles cancelaciones concurrentes.

### Pruebas y evidencia
- `tests/server.test.ts`: 27 pruebas. Cubren aislamiento por tenant, filtros de catálogo, overrides, datos del día, disponibilidad con bloqueos y `"any"`, creación de reserva, teléfono, límite de 3, tokens, concurrencia, cancelación por token/negocio, plazo y estados no cancelables.
- `fileParallelism: false` en Vitest porque todos los archivos comparten `cut_test` y hacen `TRUNCATE`.
- `pnpm test`: 4 archivos, **85 pruebas passing** (58 previas + 27 nuevas).
- `pnpm typecheck` y `pnpm lint`: sin errores.
- No se agregaron autenticación ni pantallas; `getBarberiaById` queda listo para recibir el tenant desde la sesión en el siguiente prompt.

## Prompt 3 - Página pública de reservas y cancelación

### UI y dependencias
- Componentes shadcn instalados: `button`, `card`, `input`, `label`. Los imports de `cn` se cambiaron de el paquete `cn` a `@/lib/utils`; se eliminó la dependencia `cn` y se agregó `class-variance-authority`.
- `src/app/globals.css` incluye las variables de tema shadcn para Tailwind v4 (claro y oscuro por `prefers-color-scheme`).
- `src/app/layout.tsx` usa `lang="es"`, metadata base y `viewport` con `theme-color`.
- La portada `/` es una pantalla informativa en español; no contiene enlaces hardcodeados a una barbería.

### Conexión a base de datos
- `src/server/db.ts` exporta `getDatabase()`: instancia lazy de `postgres-js` + Drizzle, cacheada en `globalThis` para no crear un pool por cada recarga en desarrollo.
- `max: 10`, `idle_timeout: 20`, `connect_timeout: 10`. Si falta `DATABASE_URL` lanza un error explícito.
- Las consultas y acciones siguen recibiendo `Database` por parámetro; solo las Server Actions y los Server Components llaman a `getDatabase()`.

### Flujo de reserva
- `src/app/(public)/[slug]/page.tsx` resuelve la barbería por slug y carga servicios y barberos con las consultas del Prompt 2. El acceso a `params` y a la base de datos ocurre dentro de `<Suspense>` por `cacheComponents`.
- `booking-flow.tsx` es cliente y concentra los pasos: servicio, barbero, fecha/hora, datos y confirmación. La lógica de negocio sigue en el servidor; el cliente solo valida teléfono y arma la entrada.
- `listBarberosPorServicio` entrega al cliente solo los barberos activos que ofrecen cada servicio; al cambiar de servicio, si el barbero elegido no aplica, se vuelve a "Cualquiera disponible".
- La disponibilidad se recarga al cambiar servicio, barbero o fecha y al reintentar. Un contador de petición descarta respuestas viejas.
- `SLOT_TOMADO` y `SLOT_NO_DISPONIBLE` muestran un mensaje humano y recargan horarios automáticamente.
- La tira de fechas se genera en el servidor desde la fecha local de la barbería (`utcToLocal(now(), timezone)`) y usa `buildDateStrip(todayLocal, anticipacionMaxDias)`. Incluye hoy y los siguientes `anticipacionMaxDias - 1` días.
- Los horarios se muestran con `utcToLocal(..., barberia.timezone)`; nunca se usa la zona del navegador.
- El resumen muestra el precio base del servicio. El total real se calcula al reservar porque puede existir `precioCentavosOverride` por barbero; la confirmación muestra el total guardado en la cita.
- El teléfono se valida en cliente y servidor con `normalizeMxPhone`; el mensaje de error es "Escribe un WhatsApp válido de 10 dígitos.".

### Token y confirmación
- La Server Action `createBookingAction` guarda el token en una cookie `httpOnly` (`cut_booking_token`), `sameSite=lax`, `secure` en producción y `maxAge` de 10 minutos. Así el token no aparece en la URL de confirmación ni en el historial.
- `/[slug]/cita/confirmada` lee la cookie, hashea el token y busca la cita filtrando por `barberiaId`; si no hay cookie o cita muestra un estado genérico sin revelar datos.
- La página de confirmación tiene `robots: noindex` y ofrece WhatsApp con mensaje prellenado y enlace a `/cancelar/<token>`.

### Cancelación
- `/cancelar/[token]` es la única pantalla que busca una cita sin `barberiaId`, porque el token es la capacidad de acceso. La consulta `getCitaByTokenHashGlobal` está documentada como excepción; a partir del resultado se usa el `barberiaId` encontrado.
- `cancelBookingAction` reutiliza `cancelBookingByToken`, que ya valida estado y `horasLimiteCancelacion`.
- La cancelación es en dos pasos dentro de la página (sin `confirm()`): "Cancelar mi cita" y luego "Sí, cancelar" / "No, volver".
- `FUERA_DE_PLAZO` muestra el enlace de WhatsApp de la barbería. Tras cancelar se llama `router.refresh()` para que el resumen refleje el nuevo estado.

### Seguridad y anti-abuso
- Honeypot `website` oculto: si viene lleno, `createBookingAction` responde éxito falso sin crear cita.
- Rate limiting en memoria con ventana deslizante: disponibilidad 120/minuto y reserva 10/hora por IP (`x-forwarded-for` o `x-real-ip`).
- Limitación conocida: en serverless cada instancia tiene su propia memoria; antes de producción se reemplazará por Turnstile/Redis. Queda anotado aquí.
- Los errores de servidor se traducen con `bookingErrorMessage` / `cancelErrorMessage`; no se exponen detalles internos.

### Pruebas y evidencia
- `tests/booking-helpers.test.ts`: formato MXN, tira de fechas, fecha/hora local, honeypot, WhatsApp, estados y mensajes de error.
- `tests/rate-limit.test.ts`: límite, ventana, llaves separadas y reset.
- `tests/citas-query.test.ts`: búsqueda por token con filtro de tenant, aislamiento entre barberías, búsqueda global y token desconocido.
- `pnpm test`: 7 archivos, **106 pruebas passing** (85 previas + 21 nuevas).
- `pnpm typecheck` y `pnpm lint`: sin errores.
- `pnpm build`: compila con Next 16.5.0; `/[slug]`, `/[slug]/cita/confirmada` y `/cancelar/[token]` quedan como rutas parcialmente prerenderizadas.

### Alcance
- No se agregaron autenticación, panel del dueño, reprogramación, WhatsApp automático, Supabase ni despliegue.

## Prompt 4 - Autenticación y alta de barbería

### Configuración y dependencias
- `@supabase/supabase-js` se usa para el cliente de Auth (registro, login, logout y `getUser`). `@supabase/ssr` es necesario para que la sesión viaje en cookies `httpOnly` y se refresque desde el servidor en App Router.
- `src/config/env.ts` valida con Zod `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `src/instrumentation.ts` importa el módulo al arrancar el runtime Node para fallar temprano si faltan. No se valida `DATABASE_URL` en ese archivo porque también se importa desde el cliente; `getDatabase()` sigue lanzando un error explícito si falta.
- `.env.example` documenta las variables con placeholders. `.env.local` sigue ignorado por `.gitignore` (`.env*`); nunca se imprimen sus valores.
- Next 16 renombró `middleware` a `proxy`. Se usa `src/proxy.ts` con `matcher: ["/panel/:path*"]`; las rutas públicas `/[slug]` y `/cancelar/*` no pasan por la protección.
- En el servidor la sesión se valida siempre con `supabase.auth.getUser()`; nunca con `getSession()` ni confiando en cookies sin verificar.

### Sesión y tenant (`src/server/session.ts`)
- `getSessionUser()` valida la sesión, hace upsert de `usuarios` con el id de Supabase y devuelve `{ id, nombre, email }`. El nombre sale de `user_metadata.nombre`, luego `full_name`, luego la parte local del correo.
- `getSessionContext()` devuelve `{ usuario, membresia } | null`. Si no hay sesión o no hay membresía devuelve `null`; el panel distingue ambos casos llamando primero a `getSessionUser()`.
- `membresias.rol` es integer en el esquema: `0 -> "dueno"` y `1 -> "barbero"`. Si hubiera varias membresías se elige la de menor rol y luego la más antigua.
- **`barberiaId` sale exclusivamente de la membresía consultada en el servidor.** Ninguna acción del panel lo recibe por parámetro, formulario o cookie. `getPanelBarberia(context, database)` recibe el contexto ya resuelto y filtra por tenant.
- `getSessionUser` y `getSessionContext` usan `cache` de React para deduplicar la lectura durante un mismo render.

### Login, registro y logout
- `/login` y `/registro` usan Server Actions con `useActionState`; la contraseña exige mínimo 8 caracteres.
- Los errores de credenciales son genéricos ("Correo o contraseña incorrectos.") y no revelan si un correo existe. El registro tampoco distingue correos ya registrados.
- El parámetro `next` solo se acepta si empieza con `/` y no con `//`, para evitar redirecciones abiertas.
- Si Supabase devuelve sesión al registrarse, se redirige a `/panel`; si el proyecto exige confirmar el correo, se muestra un aviso para revisar la bandeja.
- `cerrarSesionAction` llama a `signOut()` y redirige a `/login`.
- No se agregó callback de confirmación de correo. Si el proyecto de Supabase tiene la confirmación activada, el usuario debe confirmar desde el enlace antes de iniciar sesión; para la prueba manual se puede desactivar o confirmar el correo desde el panel de Supabase.

### Alta de barbería (`crearBarberia`)
- `src/lib/slug.ts` centraliza el formato: minúsculas, números y guiones, 3 a 40 caracteres, sin guion al inicio o final. Las mayúsculas se normalizan a minúsculas. La lista de reservados incluye `admin`, `api`, `panel`, `login`, `registro`, `cancelar`, `demo-admin`, `_next`, `static`, `app`, `www`, entre otros.
- `src/server/actions/barberia.ts` valida con Zod, normaliza el WhatsApp con `normalizeMxPhone` y crea en una sola transacción la barbería, la membresía `dueno` (`rol = 0`) y un barbero con el nombre del dueño (`usuarioId` del dueño).
- La barbería se crea con zona `America/Mexico_City` y los defaults del esquema.
- Un usuario solo puede tener una barbería por ahora. Para evitar que dos solicitudes simultáneas del mismo usuario creen dos, la transacción bloquea la fila de `usuarios` con `SELECT ... FOR UPDATE` antes de revisar la membresía.
- El slug duplicado se detecta con un chequeo previo y, como garantía final, se captura la violación `23505` de `barberias_slug_unique` y se devuelve el error tipado `SLUG_EN_USO`.
- Errores tipados: `DATOS_INVALIDOS`, `TELEFONO_INVALIDO`, `SLUG_RESERVADO`, `SLUG_EN_USO`, `YA_TIENE_BARBERIA`, `USUARIO_NO_ENCONTRADO` y `ERROR_INTERNO`.

### Panel
- `/panel/nueva` pide nombre, slug, WhatsApp y dirección opcional. Si el usuario ya tiene membresía redirige a `/panel`; si no tiene sesión redirige a `/login`.
- `/panel` muestra el nombre de la barbería, el correo del usuario, el enlace público `/<slug>` con botón para copiar, navegación móvil-first con Agenda, Servicios, Barberos y Horarios deshabilitados como "Próximamente", y el botón de salir.
- Tras crear la barbería se redirige a `/panel?creada=<slug>` para mostrar el aviso de enlace listo.
- No se implementaron CRUD de servicios/barberos/horarios, agenda, invitaciones, reprogramación, pagos ni despliegue.

### Pruebas y evidencia
- `tests/barberia.test.ts`: 21 pruebas de formato/límites/reservados de slug, alta transaccional, slug duplicado, segunda barbería del mismo usuario, teléfono inválido, usuario inexistente y slugs concurrentes idénticos (exactamente uno gana).
- `tests/session.test.ts`: 8 pruebas de upsert de usuario, membresía, roles, usuario sin membresía, origen del `barberiaId` y aislamiento entre barberías.
- `pnpm typecheck` y `pnpm lint`: sin errores.
- `pnpm test`: 9 archivos, **135 pruebas passing** (106 previas + 29 nuevas).
- `pnpm build`: compila con Next 16.5.0; `/login`, `/panel` y `/panel/nueva` quedan como rutas parcialmente prerenderizadas y `/registro` como estática.
- `src/proxy.ts` aparece en el build como "Proxy (Middleware)".

### Prueba manual guiada
1. `pnpm dev` y abrir `http://localhost:3000/registro`.
2. Registrarse con un correo y contraseña de 8+ caracteres. Si Supabase pide confirmar el correo, confirmarlo y luego iniciar sesión.
3. Al entrar, caer en `/panel/nueva` y crear la barbería con nombre, slug, WhatsApp y dirección.
4. Verificar que redirige a `/panel`, que aparece el enlace público y que el botón "Copiar enlace" copia `http://localhost:3000/<slug>`.
5. Abrir `/<slug>` en otra ventana y comprobar que carga la página pública.
6. Pulsar "Salir" y comprobar que `/panel` redirige a `/login`.

## Prompt 5 - CRUD del panel del dueño

### Autorización y aislamiento
- Toda acción de escritura recibe el `SessionContext` ya resuelto en el servidor y pasa por `requireDueno()` (`src/server/panel-context.ts`). Si no hay sesión o el rol no es `dueno`, devuelve `{ ok: false, code: "NO_AUTORIZADO" }`.
- **Ninguna acción acepta `barberiaId` desde el cliente.** El tenant sale de `context.membresia.barberiaId` y se aplica con `tenantFilter` en cada lectura/escritura por id.
- Todo recurso ajeno responde `NO_ENCONTRADO`: se filtra por `id` **y** `barberiaId`, nunca solo por id.
- Las acciones devuelven uniones discriminadas `{ ok: true, ... } | { ok: false, code }`; no lanzan excepciones de negocio. Las Server Actions de `src/app/panel/*/actions.ts` traducen los códigos a mensajes en español.

### Servicios (`src/server/actions/servicios.ts`)
- Campos: nombre 1–60, duración 5–480 y múltiplo de `barberia.pasoAgendaMin`, precio en pesos y orden.
- `src/lib/money.ts` convierte `"150"`, `"150.5"` y `"150.50"` a centavos enteros. Rechaza negativos, separadores de miles y más de dos decimales con `PRECIO_INVALIDO`.
- Crear un servicio lo asigna en la misma transacción a todos los barberos activos y no archivados (`barbero_servicios`). Los barberos inactivos no reciben la asignación.
- Editar nombre, duración, precio u orden **no toca `cita_servicios`**: los snapshots de citas existentes conservan nombre, duración y precio originales.
- Desactivar es reversible; archivar solo marca `archived_at` y `activo = false`. No hay borrado físico, así que restaurar conserva el histórico y las asignaciones.

### Barberos (`src/server/actions/barberos.ts`)
- Crear/editar nombre y orden; desactivar/activar, archivar/restaurar.
- Antes de desactivar o archivar se cuentan las citas `confirmada` con `inicio >= now`. Si hay, devuelve `TIENE_CITAS_FUTURAS` con `count`.
- Si el barbero está activo y es el último activo no archivado de la barbería, devuelve `ULTIMO_BARBERO`.
- `asignarServiciosBarbero` reemplaza el conjunto completo de `barbero_servicios` del barbero en una transacción. Valida que cada servicio sea del tenant, esté activo y no archivado (`SERVICIO_INVALIDO`), que los overrides de duración respeten el paso de agenda (`DURACION_INVALIDA`) y que los precios no sean negativos (`PRECIO_INVALIDO`).
- Las pruebas pueden inyectar `now` para que el cálculo de citas futuras sea determinista.

### Horarios (`src/server/actions/horarios.ts`)
- `src/lib/schedule.ts` centraliza el formato `HH:mm`, la conversión a minutos, la alineación al paso y la detección de traslapes. Los intervalos son semiabiertos y no cruzan medianoche.
- `reemplazarHorarios` valida los siete días recibidos (día único, horas válidas, fin > inicio, sin traslapes, alineados) y reemplaza la semana del barbero en una transacción. Los horarios globales (`barbero_id IS NULL`) no se tocan.
- Después de guardar calcula `citasFueraDeHorario`: citas `confirmada` futuras cuya hora local no cabe completa en ningún intervalo del nuevo horario. **No cancela citas**; solo reporta el conteo para que el dueño las revise.
- La copia de la semana desde otro barbero se hace en el cliente con los datos ya cargados en `horariosPorBarbero` y se persiste con `reemplazarHorarios`. La antigua acción `copiarHorariosDesdeBarbero` se eliminó por ser código muerto: ninguna pantalla la usaba.
- La prueba de integración demuestra que `getAvailability` cambia inmediatamente después de guardar: con jueves 10:00–12:00 y servicio de 30 min devuelve exactamente 16:00, 16:30, 17:00 y 17:30 UTC.
- La UI permite agregar/quitar intervalos por día, copiar un día a todos los días y copiar la semana de otro barbero antes de guardar.

### Ajustes (`src/server/actions/ajustes.ts`)
- Edita nombre, WhatsApp (normalizado con `normalizeMxPhone`), dirección, `pasoAgendaMin` (15 o 30), `antelacionMinMin`, `anticipacionMaxDias` 1–90, `bufferMin` 0–60 y `horasLimiteCancelacion` 0–72.
- `slug` y `timezone` no se reciben ni se modifican.
- Se documenta en la UI que cambiar el paso de agenda o el buffer solo afecta reservas nuevas.

### Panel y primeros pasos
- `PanelShell` comparte encabezado, logout y navegación. Servicios, Barberos, Horarios y Ajustes están activos; Agenda sigue como "Próximamente".
- `/panel` calcula los primeros pasos desde la base de datos con `getPrimerosPasos`: servicio activo no archivado, al menos un horario y WhatsApp configurado.
- Las páginas de escritura redirigen a `/panel` si el rol no es `dueno`; las acciones también lo validan en el servidor.

### Pruebas y evidencia
- `tests/money-schedule.test.ts`: 18 pruebas puras de montos y validación de horarios.
- `tests/panel-servicios.test.ts`: 7 pruebas de alta, auto-asignación, validaciones, snapshot inmutable, archivo/restauración, aislamiento y permisos.
- `tests/panel-barberos.test.ts`: 7 pruebas de CRUD, último barbero, citas futuras, overrides, aislamiento y permisos.
- `tests/panel-horarios.test.ts`: 6 pruebas de reemplazo semanal, validaciones, disponibilidad inmediata, citas fuera de horario, aislamiento (incluido barbero destino ajeno) y permisos.
- `tests/panel-ajustes.test.ts`: 5 pruebas de ajustes, rangos, teléfono, aislamiento, permisos y primeros pasos.
- `pnpm typecheck` y `pnpm lint`: sin errores.
- `pnpm test`: 14 archivos, **179 pruebas passing**.
- `pnpm build`: compila con Next 16.5.0 y agrega `/panel/servicios`, `/panel/barberos`, `/panel/horarios` y `/panel/ajustes` como rutas parcialmente prerenderizadas.

## Prompt 6 - Agenda del panel

### Alcance y estructura
- `/panel` deja de ser la pantalla de primeros pasos y redirige a `/panel/agenda`, preservando `?creada=<slug>` para el aviso de barbería recién creada.
- La agenda vive en `src/app/panel/agenda/` con un `page.tsx` de servidor y componentes cliente para las interacciones.
- La lógica de negocio sigue en `src/server/actions/agenda.ts` y `src/server/queries/agenda.ts`; los componentes cliente solo recogen datos y llaman Server Actions.
- La creación transaccional de citas se centraliza en `src/server/bookings/core.ts` (`createBookingRecord`, `calcularFin` e `isSlotTakenError`), compartido por reserva pública, cita manual y cálculo de `fin` de la reprogramación.

### Consultas
- `getAgendaDia` devuelve citas y bloqueos que tocan el día local `[inicio, fin)`, ordenados por inicio. Filtra siempre por `barberiaId`; si se pide un `barberoId` de otra barbería devuelve `null`.
- Al filtrar por barbero, se incluyen bloqueos del barbero y bloqueos globales (`barbero_id IS NULL`).
- `getAgendaSemana` normaliza la fecha al lunes con `mondayOfWeek` y compone siete llamadas a `getAgendaDia`.
- `listCitasAfectadas` solo considera citas `confirmada` que se traslapan con el bloqueo.

### Cita manual
- Exige rol `dueno`. Valida barbero, servicio y teléfono contra el tenant; un barbero ajeno devuelve `NO_ENCONTRADO`.
- No aplica límite de citas por cliente, antelación mínima, horario laboral ni validación de bloqueos. Solo respeta la constraint `citas_sin_traslape`, que sigue siendo la garantía final.
- `fueraDeHorario` se calcula contra `horarios_trabajo` (del barbero o globales) y se devuelve como aviso, pero no impide crear la cita.
- El `fin` incluye el `bufferMin` de la barbería, igual que la reserva pública.
- El origen se guarda como `manual` y se crea/actualiza el cliente por `(barberiaId, telefonoE164)`.

### Estados, notas y reprogramación
- `completada` y `no_asistio` solo se permiten desde `confirmada` y con `inicio <= now`. Deshacer a `confirmada` solo se permite desde `completada` o `no_asistio`.
- La actualización incluye el estado esperado en el `WHERE` para evitar carreras.
- `editarNotasCita` recorta y guarda `null` si queda vacío; máximo 500 caracteres.
- `reprogramarCita` solo aplica a citas `confirmada`. Conserva la duración original (`fin - inicio`) y el total; solo cambia barbero, inicio y fin. Valida que el nuevo barbero ofrezca todos los servicios de la cita.
- La reprogramación corre en una transacción y traduce la violación `23P01` a `SLOT_TOMADO`.

### Bloqueos
- Un bloqueo de día completo va de las 00:00 locales del día a las 00:00 del día siguiente. Un bloqueo por horas usa la misma fecha y exige `fin > inicio`.
- `barberoId` nulo significa "todos los barberos". Un barbero ajeno devuelve `NO_ENCONTRADO`.
- El borrado es físico y filtrado por tenant.
- Al crear un bloqueo se devuelven las citas `confirmada` afectadas para que el dueño las revise; no se cancelan automáticamente.

### Cancelación desde el panel
- `cancelarCitaPanel` reutiliza `cancelBookingByBusiness`, que no aplica el plazo de cancelación del cliente y marca `cancelada_negocio`.
- Un estado no cancelable se traduce a `TRANSICION_INVALIDA`; una cita de otro tenant a `NO_ENCONTRADO`.

### UI y Next 16
- `Dialog`, `Textarea` y `Badge` se implementaron con el patrón shadcn usando el paquete unificado `radix-ui`. `Select` es un `<select>` nativo estilizado para evitar dependencias adicionales.
- La agenda es mobile-first: la vista semanal muestra tarjetas por día y la vista diaria usa tarjetas apiladas.
- Next 16 con Cache Components exige que los datos de request (`cookies`, `searchParams`) estén dentro de `<Suspense>` o que la ruta se declare bloqueante. Como el panel depende de sesión y tenant antes de renderizar, `/panel` y `/panel/agenda` usan `export const instant = false`.

### Pruebas y evidencia
- `tests/panel-agenda.test.ts`: 22 pruebas de consultas, bloqueos próximos, aislamiento, cita manual, estados, notas, reprogramación, bloqueos, cancelación y permisos.
- `pnpm typecheck` y `pnpm lint`: sin errores.
- `pnpm test`: 15 archivos, **201 pruebas passing**.
- `pnpm build`: compila con Next 16.5.0; `/panel` y `/panel/agenda` quedan como rutas dinámicas (`ƒ`).

### Alcance
- No se agregaron notificaciones automáticas por WhatsApp, reprogramación pública ni recordatorios. Los bloqueos no cancelan citas automáticamente.

## Corrección previa al 6.5 - Creación de citas

### Núcleo compartido
- `src/server/bookings/core.ts` es el único punto que inserta en `clientes`, `citas` y `cita_servicios`. `createBookingRecord` hace el upsert del cliente por `(barberiaId, telefonoE164)`, calcula `fin = inicio + duración efectiva + buffer`, toma el total del precio efectivo, inserta la cita y el snapshot, y traduce la violación `23P01` de `citas_sin_traslape` a `SLOT_TOMADO`.
- `calcularFin(inicio, duracionMin, bufferMin)` concentra la regla de `fin`. La reserva pública y la cita manual pasan duración + buffer; la reprogramación pasa la duración original sin buffer porque el fin previo ya lo incluía.
- `isSlotTakenError` vive también en el núcleo; se eliminaron `src/server/actions/cita-record.ts` y `src/server/actions/db-errors.ts`.

### Diferencias que quedan fuera
- `createBooking` conserva la validación de slot, el token y el límite de 3 citas futuras por cliente.
- `crearCitaManual` conserva la autorización de dueño, la validación de barbero/servicio del tenant, el aviso `fueraDeHorario` y no genera token. Puede ignorar antelación, horario y bloqueos.
- La constraint de exclusión sigue siendo la garantía final de concurrencia: tres citas manuales simultáneas al mismo hueco dejan exactamente un ganador y dos `SLOT_TOMADO`.

### Pruebas agregadas
- `getAgendaDia` ubica una cita de 23:30 locales (05:30 UTC del día siguiente) en el día local correcto y no en el siguiente.
- Una cita que cruza la medianoche local aparece en ambos días.
- Tres `crearCitaManual` concurrentes comparten hueco: 1 `ok` y 2 `SLOT_TOMADO`.
- Reserva web y cita manual del mismo servicio, barbero e inicio producen el mismo `fin`.
- Total: 15 archivos y **205 pruebas passing**.

## Prompt 6.5 - Buffer y paso por barbero + decisión sobre WhatsApp

### Decisión de producto: WhatsApp
- Los recordatorios automáticos de WhatsApp quedan cancelados por ahora. No se construyó envío de mensajes, cron ni integración con Meta.
- Se conserva la columna `citas.recordatorio_enviado_at` para que n8n la use después.
- Se conserva el botón manual "Escribir por WhatsApp" existente en la confirmación y en la agenda; solo abre WhatsApp con un mensaje prellenado, no automatiza nada.
- Plan renumerado: Prompt 7 = invitar barberos con su usuario y permisos; Prompt 8 = despliegue (Vercel, Supabase real, Turnstile); después, con clientes reales, recordatorios vía n8n.

### Esquema y migración
- `barberos.buffer_min` y `barberos.paso_agenda_min` son nullable. Checks: buffer 0–60 y paso 15 o 30. Nulo significa "usar el valor de la barbería".
- Migración `0004_tidy_marten_broadcloak.sql` generada con `drizzle-kit generate` y aplicada con `pnpm db:migrate` a `cut` y `cut_test`.

### Resolución y cálculo
- `resolverParametrosBarbero(barberia, barbero)` es una función pura en `src/lib/availability/parameters.ts`; devuelve `{ bufferMin, pasoMin }` con fallback al valor de la barbería.
- `getAvailability` lo usa para barbero concreto y para `"any"` (cada barbero con su propio paso y buffer).
- `createBooking` y `crearCitaManual` lo usan a través del núcleo común; el `fin` usa el buffer del barbero elegido y el servidor nunca confía en el cliente.
- `reprogramarCita` suma las duraciones del snapshot y recalcula `fin` con el buffer del barbero destino.

### Panel y horarios
- `/panel/barberos` expone ambos campos con "Usar el de la barbería". La acción valida con Zod y devuelve `BUFFER_INVALIDO` o `PASO_INVALIDO` además de los errores existentes.
- `reemplazarHorarios` valida la alineación con el paso resuelto del barbero.
- Al cambiar el paso, `actualizarBarbero` devuelve `horariosDesalineados` (conteo) sin borrar ni modificar horarios. La UI muestra el aviso.

### Ambigüedades resueltas
- La reprogramación no conserva el `fin - inicio` anterior: recalcula con las duraciones del snapshot y el buffer del barbero nuevo, porque el buffer es una propiedad del barbero elegido.
- El aviso `horariosDesalineados` se calcula al actualizar un barbero. Cambiar el paso de la barbería en Ajustes no borra horarios ni emite ese aviso; queda anotado como deuda.
- El campo desalineado se cuenta por fila de `horarios_trabajo` cuyo inicio o fin no es múltiplo del paso resuelto.

### Pruebas y evidencia
- `tests/barbero-parametros.test.ts`: 11 pruebas de disponibilidad con buffers distintos, `"any"`, `fin` de reserva/manual/reprogramación, fallback, rangos, aislamiento y permisos.
- `tests/panel-horarios.test.ts`: 2 pruebas nuevas de alineación con paso resuelto y aviso de horarios desalineados.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build`: sin errores.
- Total: 16 archivos y **218 pruebas passing**.

## Prompt 7 - Invitaciones y permisos

### Modelo de invitación
- La invitación vive en `invitaciones` y apunta a un barbero existente sin usuario (`barberos.usuario_id IS NULL`). No se crean usuarios desde el servidor: el barbero se registra o inicia sesión con Supabase y luego acepta el enlace.
- El token se genera con 32 bytes aleatorios y solo se guarda su SHA-256. La respuesta de `crearInvitacion` es el único momento en que el token en claro existe; la UI lo convierte en un enlace y no se vuelve a mostrar.
- Vigencia fija de 7 días. Una invitación es válida si `usada_at` y `revocada_at` son nulos y `expira_at > now`. Revocar solo marca `revocada_at`; no hay borrado físico.
- La tabla tiene FK compuesta `(barbero_id, barberia_id)` hacia `barberos (id, barberia_id)` para impedir invitar barberos de otra barbería y RLS habilitado como el resto de tablas.

### Aceptación transaccional
- `aceptarInvitacion` corre en una transacción y bloquea con `FOR UPDATE` al usuario, la invitación y el barbero. Así dos aceptaciones simultáneas del mismo token dejan un solo ganador.
- Rechaza token inválido, expirado, usado o revocado (`INVITACION_INVALIDA`), usuario inexistente (`USUARIO_NO_ENCONTRADO`), usuario que ya tiene cualquier membresía (`USUARIO_YA_TIENE_BARBERIA`) y barbero ya vinculado (`BARBERO_YA_LIGADO`).
- El orden importa: primero se valida la invitación y el barbero; solo después se inserta la membresía `rol = 1` y se actualiza `barberos.usuario_id`. Las actualizaciones incluyen el estado esperado en el `WHERE` para detectar carreras.

### Desvincular
- `desligarBarbero` solo lo puede hacer el dueño. Borra la membresía del usuario en esa barbería únicamente si su rol es `1` y limpia `barberos.usuario_id`. No borra al barbero, sus citas ni sus horarios.
- Un dueño no se puede desligar a sí mismo por esta vía porque su membresía tiene `rol = 0`; la operación devuelve `NO_ENCONTRADO`.

### Permisos por rol
- `src/server/permissions.ts` es la única fuente de autorización. Ninguna acción decide permisos por su cuenta ni recibe el rol desde el cliente.
- El dueño puede todo dentro de su `barberiaId`. El barbero solo puede operar sobre su propio `context.barberoId`: ver y gestionar su agenda, crear citas manuales, ver/editar sus horarios, gestionar sus bloqueos (nunca los globales `barbero_id IS NULL`) y editar su perfil.
- El barbero no puede gestionar servicios, barberos, invitaciones, desvincular ni ajustes. Para ocultar la existencia de recursos ajenos, los rechazos de un barbero usan `NO_ENCONTRADO`; el resto usa `NO_AUTORIZADO`.
- La agenda y los horarios del panel derivan el barbero visible de `SessionContext.barberoId`; el filtro por barbero de la URL se ignora para un barbero. Los bloqueos ajenos no se listan.
- `SessionContext.barberoId` se resuelve en el servidor con `getBarberoIdForUsuario(usuarioId, barberiaId)` a partir de la membresía; nunca llega desde el cliente.

### UI y rutas
- `/panel/barberos` muestra el estado de acceso de cada barbero: crear/copiar enlace, invitaciones pendientes con revocación y desvincular usuario.
- `/invitacion/[token]` es pública: muestra la barbería y el barbero, y ofrece iniciar sesión o registrarse con `next` seguro. Con sesión activa muestra el botón de aceptar.
- `/panel/perfil` permite al barbero editar su nombre; es la única escritura de perfil y usa `perfil.editar`.
- `PanelShell` recibe el rol y oculta Servicios, Barberos y Ajustes al barbero. Las páginas de dueño siguen usando `requireDuenoPanel`.
- `/registro` se retiró como formulario público: ahora solo explica que el acceso es por invitación. La cuenta se crea dentro de `/invitacion/[token]`, con el token validado en el servidor.

### Pruebas y evidencia
- `tests/permissions.test.ts`: matriz de permisos por rol, tenant ajeno, barbero sin vínculo y códigos de denegación.
- `tests/panel-invitaciones.test.ts`: creación, hash del token, aislamiento, revocación, aceptación, reutilización, expiración, usuario con barbería, barbero ya vinculado, desvinculación y permisos.
- Se actualizaron `tests/panel-agenda.test.ts` y `tests/panel-horarios.test.ts` para reflejar que el barbero sí puede operar sobre su propio recurso y que un recurso ajeno devuelve `NO_ENCONTRADO`.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` sin errores. Total: 18 archivos y **244 pruebas passing**.

## Prompt 7.5 - Administración de plataforma

### Modelo de administrador
- `admins_plataforma` es una tabla aparte de `membresias`: un admin de plataforma no pertenece a una barbería. Se relaciona 1:1 con `usuarios` mediante un índice único y una FK.
- El alta de administradores es operativa y fuera de la UI: `pnpm admin:crear <correo>` exige que el usuario ya exista en `usuarios` y hace `onConflictDoNothing`. No hay auto-servicio ni borrado de admins.
- La autorización se valida en el servidor con `esAdminPlataforma`/`getAdminContext`; el `adminUsuarioId` que reciben las acciones puras se revalida contra la tabla. Las Server Actions de `/admin` usan el usuario de la sesión, nunca un id enviado por el navegador.
- `/admin` queda protegido por el proxy (refresco de sesión) y por `requireAdmin`: sin sesión o con sesión sin registro en `admins_plataforma` ejecuta `notFound()` (404), sin revelar la existencia de la ruta.

### Alta de barberías e invitación del dueño
- `crearBarberiaAdmin` crea en una transacción la barbería (zona `America/Mexico_City`, activa), un barbero inicial sin usuario con el nombre de la barbería y una invitación con `rol = "dueno"` para ese barbero.
- No se crean usuarios desde el servidor: el dueño se registra o inicia sesión con Supabase y acepta el enlace de `/invitacion/[token]`. Es el mismo flujo de invitaciones del Prompt 7, extendido con el rol.
- `invitaciones.rol` es un enum `dueno`/`barbero` con default `barbero`; `aceptarInvitacion` traduce `dueno` a membresía `rol = 0`. La migración `0006_absent_the_phantom.sql` mantiene compatibles las invitaciones existentes.
- `generarInvitacionDueno` revoca las invitaciones de dueño vigentes de esa barbería y emite una nueva; así solo hay un enlace válido a la vez. Falla con `SIN_BARBERO_INICIAL` si no hay barbero y con `BARBERO_YA_LIGADO` si el barbero inicial ya tiene usuario.
- El token se devuelve en claro solo en la respuesta de la acción; en base solo se guarda su SHA-256. La UI muestra el enlace una vez con botón de copiar.

### Estado y auditoría
- `cambiarEstadoBarberia` alterna `barberias.activa`; una barbería suspendida conserva sus datos y deja de aceptar reservas nuevas porque la página pública solo resuelve barberías activas.
- `auditoria` guarda `admin_id`, `accion`, `barberia_id` opcional y `detalle` JSONB. Se escribe dentro de la misma transacción que la mutación; si la transacción falla, no queda registro.
- Acciones auditadas: `barberia.crear`, `barberia.suspender`, `barberia.reactivar`, `invitacion.dueno.generar` e `invitacion.dueno.revocar`.
- `listBarberiasAdmin` calcula el estado como `suspendida` si `activa = false`, `activa` si ya existe una membresía `rol = 0`, y `pendiente` en caso contrario. La invitación pendiente exige `usada_at` y `revocada_at` nulos y `expira_at > now`.
- `listAuditoriaAdmin` devuelve los últimos 30 movimientos (máximo 100) con el correo del admin y el nombre de la barbería; no hay filtros ni paginación todavía.

### UI y alcance
- `/admin` es mobile-first y reutiliza los componentes existentes (`Card`, `Button`, `Input`, `Label`, `Badge`). No se agregó un layout de plataforma separado.
- El registro público `/panel/nueva` se retiró junto con su acción pública de crear barbería; el único flujo de alta es crear desde `/admin` y compartir el enlace del dueño.
- No hay envío automático del enlace del dueño. Se copia y comparte manualmente, igual que las invitaciones de barberos.

## Corrección - Cache Components y Date.now()

- El error `Next.js encountered the unstable value Date.now() while prerendering` no se corrige con `export const instant = false`: viene del prerender, no de la validación de navegación instantánea. La solución es que la lectura dinámica ocurra en un componente async bajo `<Suspense>` y después de `await connection()`.
- `/admin` ganó un `layout.tsx` con `<Suspense>` y un fallback simple. El guard (`AdminGuard`) es un componente async hijo; no lee sesión en el layout.
- `requireAdmin` llama `await connection()` antes de `getSessionUser()`. Sin sesión o sin registro en `admins_plataforma` ejecuta `notFound()`.
- El mismo patrón se aplicó a `/invitacion/[token]`, que también prerenderizaba `new Date()` o la sesión de Supabase. `/panel/nueva` se eliminó.
- `next-env.d.ts` no se versiona con la ruta `.next/dev`; se restaura antes de commitear porque es un artefacto de `next dev`.

## Corrección 7.5 - Registro por invitación y cierre de `/panel/nueva`

- `supabase.auth.signUp` vive solo en `src/app/invitacion/[token]/actions.ts`. La acción valida el token contra la base con `getInvitacionPorToken` antes de crear la cuenta; sin token válido devuelve "El acceso es por invitación." y no llama a Supabase. `/registro` quedó como página informativa sin formulario ni acción.
- Se eliminó `/panel/nueva` junto con `crearBarberiaAction`, la función pura `crearBarberia` y sus pruebas. El alta de barberías solo ocurre desde `/admin`.
- `/panel` muestra una pantalla neutral a un usuario autenticado sin membresía ("Tu cuenta aún no tiene una barbería asignada. Contacta a quien te invitó."). Si el usuario es admin de plataforma se le redirige a `/admin`; si la membresía existe pero la barbería ya no, también vuelve a `/panel`.
- `requirePanel` y `requireAdmin` usan `notFound()` para no revelar rutas: `/admin` responde 404 sin sesión o sin registro en `admins_plataforma`.
- `crearCitaManual` rechaza barberías suspendidas con `NO_ENCONTRADO`; la reserva pública ya las rechazaba vía `getBarberiaBySlug`. Ambas vuelven a funcionar al reactivar.
- La autorización por rol se centraliza en `permissions.ts` con `esDueno`/`esBarbero`/`puede`; `PanelShell` recibe un booleano y ya no compara roles. Los mapeos numéricos de `membresias.rol` en `session.ts` e `invitaciones.ts` se conservan como capa de persistencia.
- Pruebas nuevas: guard de `/admin` con mocks (404 sin sesión/no admin, acceso admin), registro por invitación con Supabase mockeado, dos aceptaciones simultáneas del token de dueño, suspensión/reactivación en reserva pública y cita manual, y guard del panel neutral. Las pruebas de slug se conservaron en `tests/slug.test.ts`.

## Pruebas de concurrencia de invitaciones

- `tests/invitaciones-concurrencia.test.ts` cubre tres escenarios con `Promise.all`: token de barbero con dos usuarios distintos, token de dueño con dos usuarios distintos y el mismo usuario aceptando dos veces.
- Las pruebas verifican que exactamente una aceptación devuelve `ok`, que la otra devuelve un código tipado de `InvitacionErrorCode`, que solo existe una membresía, que `barberos.usuario_id` queda ligado al ganador y que `invitaciones.usada_at` tiene valor.
- El helper `test-db.ts` usa `max: 10`; la prueba exige `testClient.options.max >= 5`.
- Para demostrar el uso de conexiones distintas, la base de pruebas se envuelve en un proxy que registra `pg_backend_pid()` al iniciar cada transacción y espera una barrera hasta que ambas estén abiertas. Así las dos aceptaciones compiten realmente en paralelo sobre conexiones diferentes del pool, no en secuencia.
- `aceptarInvitacion` ya bloquea usuario, invitación y barbero con `FOR UPDATE` y escribe con condiciones (`usada_at IS NULL`, `revocada_at IS NULL`, `barbero.usuario_id IS NULL`) más `RETURNING`; las pruebas confirman que no requiere cambios.

## Errores de registro por invitación

- Cuando `supabase.auth.signUp` falla, el servidor registra con `console.error` únicamente `error.code`, `error.status` y `error.message`. Nunca se registran el correo, la contraseña ni el token.
- El mensaje al usuario se elige por código: `weak_password` indica que la contraseña no cumple los requisitos; `over_email_send_rate_limit` pide intentar más tarde; `user_already_exists` y `email_exists` invitan a iniciar sesión desde la invitación. Cualquier otro código conserva el mensaje genérico.
- Las pruebas con el cliente de Supabase simulado verifican los mapeos y que el registro no incluya datos sensibles.

## Corrección - Prerender bloqueante del panel y deduplicación de sesión

- El error `Next.js encountered the unstable value Date.now() while prerendering` en `/panel/*` venía de ejecutar la lectura de sesión de Supabase (`getUser` → `__loadSession` → `Date.now()`) durante el prerender del cascarón. Igual que en `/admin`, la solución es `await connection()` antes de `getUser()`/`getSessionContext()` y tener toda lectura dinámica dentro de un componente async bajo `<Suspense>`.
- `src/app/panel/layout.tsx` es un cascarón estático con `<Suspense>`. El guard (`PanelGuard`) es un componente async hijo que llama a `requirePanelSession`; no lee sesión en el layout.
- `requirePanelSession` y `requirePanel` se envuelven en `cache()` de React y empiezan con `await connection()`. El `cache()` hace que el layout y la página compartan una sola resolución de sesión por petición aunque ambos la pidan. `requirePanel` conserva las redirecciones (login, admin de plataforma, pantalla neutral y rol no dueño).
- El guard del layout solo exige sesión, no membresía: así la pantalla neutral `/panel` (usuario autenticado sin barbería) no entra en un ciclo de redirección. Las comprobaciones de membresía y rol siguen en `requirePanel`/`requireDuenoPanel`, ya dentro del `*Content` de cada página.
- `/panel/agenda` deja de usar `export const instant = false`: `searchParams`, `requirePanel()` y `new Date()` viven en `AgendaContent`, bajo `<Suspense>`. El componente exportado es síncrono.
- Para bajar el costo de navegación, `getAgendaSemana` carga la barbería y valida el barbero una vez y reutiliza `buildAgendaDia` por día; `getPrimerosPasos` acepta la barbería ya cargada. La semana pasa de repetir `getBarberiaById`/`barberoPertenece` siete veces a una.
- Llamadas de sesión por navegación: una `getUser()` en el render (deduplicada con `cache()`) y otra en el proxy para refrescar cookies. Reducirlo a una sola requiere evaluar `getClaims()` con llaves asimétricas o cambiar el punto de refresco; no se hizo en este cambio.

## Prompt 7.8 - Shell móvil y navegación por rol

- La navegación se calcula con funciones puras en `src/lib/navigation.ts` (`panelNavItems`, `panelMobileNav`, `adminNavItems`, `adminMobileNav`, `esRutaActiva`, `hrefAgenda`). El servidor decide qué enlaces existen por rol; el cliente solo marca la ruta activa con `usePathname` y `aria-current`.
- `NavLink` es el único componente cliente que resuelve el estado activo. Las rutas raíz (`/panel`, `/admin`) coinciden exactamente para que "Barberías" no se marque en "Auditoría".
- El panel y la administración comparten la misma estructura responsive: barra lateral fija en `md:` y barra inferior fija en móvil con `env(safe-area-inset-bottom)`. La hoja "Más" y el menú de cuenta reutilizan `Dialog` de `radix-ui`; no se agregó una dependencia nueva.
- La barra móvil del panel muestra tres accesos principales y el resto en "Más": dueño `Agenda/Servicios/Horarios`; barbero `Agenda/Horarios/Perfil`. La barra de administración muestra `Barberías/Auditoría` y "Más" para salir o volver al panel.
- `/admin` se dividió en `/admin` (barberías) y `/admin/auditoria` para que el estado activo sea por ruta y para aligerar cada página. `AdminShell` recibe `tienePanel`, calculado en `requireAdmin` con `getMembresia`, y solo muestra "Ir a mi panel" cuando existe membresía.
- `requireAdmin` se envuelve en `cache()` para que el guard del layout y la página compartan la misma validación; conserva `await connection()` y `notFound()`.
- La agenda usa una barra compacta (`AgendaToolbar`) con anterior/fecha/siguiente/Hoy y una segunda fila con Día/Semana y filtro de barbero. El botón "Nueva cita" es un FAB en móvil y queda oculto en escritorio, donde sigue en la cabecera de la tarjeta. `hrefAgenda` se movió a `src/lib/navigation.ts` para compartirlo entre servidor y cliente.
- Cada módulo tiene `loading.tsx` con un esqueleto que imita el shell (`ShellSkeleton`), para que la navegación no muestre un layout distinto mientras carga.
- Los enlaces públicos y el botón de copiar viven en la barra lateral de escritorio; en móvil se accede al panel y a salir desde "Más" y el menú de cuenta.
- El shell sigue viviendo en cada página (no en el layout) para no romper la pantalla neutral `/panel` ni duplicar la lectura de sesión; por eso los `loading.tsx` dibujan su propio esqueleto de barra lateral.

### Pruebas y evidencia
- `tests/navigation.test.ts`: 11 pruebas de enlaces por rol, distribución de la barra móvil, rutas activas y `hrefAgenda`.
- `tests/admin-guard.test.ts`: se agregó `getMembresia` al mock y una prueba de `tienePanel`.
- `pnpm typecheck`, `pnpm lint`, `pnpm test --run` (24 archivos, 288 pruebas) y `pnpm build` sin errores.

## Próximos pasos pendientes
- Prompt 8: despliegue (Vercel, Supabase real, Turnstile).
- Administración de plataforma: filtros/paginación de auditoría y alta de admins desde UI.
- Envío automático de invitaciones y limpieza de invitaciones expiradas.
- Después, con clientes reales: recordatorios vía n8n.
- Callback de confirmación de correo si se activa esa opción en Supabase.
- Reemplazar el rate limiting en memoria por una solución distribuida antes de producción.
- Validar el shell móvil en dispositivos reales (Safari iOS/Android) y ajustar el FAB si cambia la barra del navegador.

## Rediseño oscuro del panel e Inicio

- El tema "Navaja & Estilo" se aplica con la clase `.panel-theme`, que redefine las variables de shadcn dentro de su subárbol. No se usó `prefers-color-scheme` ni un `<html class="dark">` global para que el panel sea oscuro siempre sin alterar login, página pública ni `/admin`.
- `.panel-theme` solo declara variables, `color-scheme` y tipografía; no pinta fondo ni color propios. Así un diálogo portalizado puede recibir `panel-theme` sin perder su `bg-card`. El fondo del shell se pinta con utilidades (`bg-background text-foreground`).
- Los diálogos de Radix se portalizan fuera del shell, por eso `UserMenu`, `MobileMore`, `NuevaCitaDialog`, `BloqueoDialog` y `CitaDetalle` aplican `panel-theme` a su `DialogContent`. El shell pasa el tema mediante la prop `themeClassName` a los componentes compartidos con `/admin`.
- Inicio vive en `/panel` y reutiliza `requirePanel`/`getPanelBarberia`. La consulta `getInicioResumen` es de solo lectura y no modifica la lógica de reservas. El rol barbero se filtra con `barberoId` del contexto de sesión, nunca desde el cliente.
- La navegación agrega `inicio` como primera sección. En móvil la barra se calcula con `gridTemplateColumns` según `primary.length + 1` para soportar 4 accesos + "Más" (dueño) y 3 + "Más" (barbero) sin romper la retícula.
- La tipografía Inter se carga en el layout raíz y se aplica solo a `.panel-theme` mediante `font-family`; el resto de la app sigue con Geist.

## Rediseño visual del admin desde Stitch

- `/admin` ahora comparte `.panel-theme` con el panel: misma paleta, Inter, tarjetas y barra inferior. No se creó un segundo sistema de estilos; las etiquetas de estado usan los tokens `status-*` y el emblema azul/rojo.
- El layout de escritorio se corrigió de raíz: ambos shells pasan de `md:grid` a `md:flex`, con sidebar `md:w-64 md:shrink-0`, contenido `min-w-0 flex-1`, `overflow-x-hidden` en el cascarón y `main` con `max-w-5xl`. Esto evita el recorte del sidebar y el hueco vacío por el antiguo `max-w-3xl` centrado.
- Las cifras del dashboard salen de `getAdminResumen`, que solo devuelve conteos agregados: total de barberías, activas, pendientes, suspendidas, citas de los últimos 30 días y conteos de cuatro ventanas semanales de 7 días. La consulta valida al admin con `esAdminPlataforma` y acepta `now` para pruebas deterministas.
- La gráfica es puramente presentacional: no hay librería de charts. La altura de cada barra se calcula con el máximo de la serie y, si no hay citas, se muestra un estado vacío.
- `/admin/nueva` reutiliza `crearBarberiaAdminAction` y `AdminCrearFormState`; no cambia validaciones ni permisos. La vista previa de la URL es relativa (`/slug`) para no inventar un dominio. El estado de éxito vive en el mismo componente porque el token solo existe una vez en la respuesta de la acción.
- `/admin/auditoria` conserva `listAuditoriaAdmin` y solo cambia la presentación a línea de tiempo. No se muestran filtros ni paginación porque no existen en la consulta.
- Sin datos ficticios: se omitieron los textos y cifras del mockup (nombres, dominios, "24 activas", "30 en total", "Sem 46", avatar de ejemplo). Se usan cifras reales o estados vacíos.

## Pulido visual - cascarón persistente, esqueletos y movimiento

### Cascarón en el layout
- `PanelGuard` y `AdminGuard` viven en `src/app/panel/layout.tsx` y `src/app/admin/layout.tsx` dentro de `<Suspense>`, y montan `PanelShell`/`AdminShell` alrededor de `children`. Las páginas solo devuelven contenido. Esto corrige el problema de que cada `loading.tsx` pintaba un `ShellSkeleton` completo y el cascarón se repintaba al cambiar de módulo.
- `requirePanelShell()` se envuelve en `cache()` y resuelve usuario, contexto, barbería y base una sola vez por petición. No redirige cuando falta membresía o barbería; el guard devuelve `children` sin shell para conservar la pantalla neutral de `/panel`. `requirePanel()` se construye sobre él y conserva las redirecciones existentes (login, admin de plataforma, pantalla neutral y rol no dueño).
- `/panel` también usa `requirePanelShell()`, así reutiliza la barbería que ya cargó el guard en lugar de consultarla de nuevo. `AdminGuard` conserva `requireAdmin()` con `notFound()` y la redirección de administradores de plataforma.
- Los `loading.tsx` por módulo dejaron de renderizar `ShellSkeleton`: ahora renderizan el esqueleto de contenido (`InicioSkeleton`, `AgendaSkeleton`, etc.). `ShellSkeleton` queda solo como fallback del layout en la primera carga. La cabecera, la barra lateral y la barra inferior no se repintan al navegar.
- `PanelShell` y `AdminShell` envuelven el contenido en `NavigationFeedback`. El `stagger` vive en el contenedor de contenido, por lo que los hijos nuevos se animan sin volver a montar el cascarón.

### Navegación inmediata
- `NavigationFeedback` guarda un `pendingHref` en contexto y dibuja una barra fina `nav-progress` en la parte superior. `NavLink` marca el enlace como activo desde el clic; `LinkStatusWatcher`, hijo del `Link`, usa `useLinkStatus()` para confirmar la navegación pendiente. Se mantiene `prefetch` y se ignoran clics con `meta/ctrl/shift/alt` o botón distinto de 0.
- El estado pendiente se limpia al cambiar `pathname` o tras 4 s como red de seguridad. No se agregó estado global ni se tocó la resolución de sesión.

### Esqueletos y estados vacíos
- Cada esqueleto imita la forma de su pantalla (KPIs 2×2, cabecera, formularios, listas y filas). `Skeleton` centraliza el shimmer con `aria-hidden`; el bloque `prefers-reduced-motion` apaga el shimmer.
- `EmptyState` centraliza icono en círculo `bg-brand-muted text-brand-bright`, título, descripción y acción opcional. Se usa en Inicio, Agenda, Servicios, Barberos, Horarios, Perfil, Admin y Auditoría; no muestra cifras ficticias.

### Movimiento y dependencia `motion`
- Se usa CSS para lo simple: `stagger` (fade + 8 px, 40 ms entre hijos), `bar-grow` para la gráfica, `nav-progress`, overlay/diálogo y `active:scale-95` en botones. Todo respeta `prefers-reduced-motion: reduce`.
- `motion@15.0.1` se agregó solo para `AnimatedNumber`, porque animar un número con `requestAnimationFrame` propio duplicaría lógica, easing y limpieza de suscripciones. El componente es cliente, pequeño y aislado; el resto de la interfaz no importa `motion`.
- `AnimatedNumber` usa `useReducedMotion` y un `useSyncExternalStore` para saber cuándo ya montó. Así el primer render de servidor y cliente coincide (0), no hay parpadeo del valor final y luego 0, y con movimiento reducido se muestra el valor final sin animar. El valor final queda en `sr-only` para lectores de pantalla.
- El saludo y el primer nombre se movieron a `src/lib/greeting.ts` (función pura) y usan la hora local de la barbería vía `utcToLocal`; no usan la zona del navegador.

### Rendimiento medido
- JS de cliente (`.next/static/chunks`): antes de este cambio **26 archivos, 880.7 KB raw / 289.0 KB gzip**; después **28 archivos, 893.9 KB raw / 291.0 KB gzip**. Delta neto **+13.2 KB raw / +2.0 KB gzip**, porque Turbopack reempaquetó chunks. El chunk que contiene `motion` pesa **75.0 KB raw / 27.7 KB gzip** y solo se carga en las pantallas que usan `AnimatedNumber`.
- TTFB con `pnpm start`, 5 peticiones por ruta, sin sesión: `/` 43.6 ms, `/login` 63.2 ms, `/panel` 16.6 ms, `/panel/agenda` 14.0 ms, `/panel/servicios` 13.7 ms, `/panel/barberos` 14.5 ms, `/panel/horarios` 14.7 ms, `/panel/perfil` 13.7 ms, `/panel/ajustes` 13.4 ms, `/admin` 74.8 ms, `/admin/auditoria` 64.7 ms, `/admin/nueva` 61.7 ms. Las rutas del panel sin sesión redirigen a login; la navegación autenticada entre módulos no se pudo cronometrar desde el CLI por falta de credenciales de prueba. La mejora estructural se apoya en el cascarón persistente, `prefetch` y los esqueletos de contenido.

### Alcance
- No se cambió lógica de negocio, permisos ni Server Actions. Los cambios son de presentación, carga y navegación; las pruebas existentes siguen pasando y se agregaron pruebas puras de `greeting`.

## SQL de importación para Supabase

- `esquema-supabase.sql` es una versión fiel del esquema Drizzle actual, no una versión endurecida. Se priorizó que las pruebas posteriores corran contra la misma estructura que usa la app; los FKs faltantes, checks y `NOT NULL` quedan para una migración Drizzle separada.
- El archivo elimina `\restrict`/`\unrestrict`, el esquema `drizzle` y `drizzle.__drizzle_migrations`. Importar un historial de migraciones vacío haría que `drizzle-kit migrate` intentara replay de `0000`–`0006`; si se usa Drizzle Migrate, conviene correrlo sobre una base vacía, no aplicar este SQL.
- La transacción `BEGIN`/`COMMIT` evita dejar objetos a medias. `SET LOCAL search_path = public, extensions` permite que `btree_gist` se resuelva tanto si se instala en `public` como si Supabase ya lo tiene en `extensions`.
- `btree_gist` se instala en `public` con `IF NOT EXISTS` para que la constraint de exclusión no dependa de un `search_path` vacío. Es una decisión de compatibilidad, no de exposición: los `REVOKE` posteriores retiran privilegios a `anon`/`authenticated`.
- Se revocan privilegios de tablas, secuencias, funciones y `CREATE` sobre `public` a `anon`/`authenticated`, además de los default privileges. La app no usa PostgREST para leer tablas; usa `DATABASE_URL` en el servidor.
- RLS queda habilitado sin políticas (deny-all para roles no privilegiados). No se usa `FORCE ROW LEVEL SECURITY` porque la app conecta con el rol `postgres` y forzarlo podría romperla; la RLS no es la frontera de tenant de esta app, lo es `src/server/tenant.ts`.
- Las pruebas de importación se hicieron en una base temporal local de PostgreSQL 16, no en el proyecto real de Supabase. La validación contra Supabase queda pendiente.

## Validación del esquema real de Supabase y causa del login

- La validación se hizo con `supabase db query --linked --project-ref ...`, que usa la Management API y la sesión del CLI; no requiere la contraseña de la base. Las consultas fueron de solo lectura.
- El esquema público del proyecto CUT coincide con el local: 14 tablas, 108 columnas, 30 constraints, 39 índices, 9 FKs, 14 tablas con RLS, 0 políticas, `citas_sin_traslape`, `btree_gist` en `public` y 3 enums. La única diferencia textual está en el `WHERE` de la constraint de exclusión porque PostgreSQL 17 lo imprime con casts explícitos; es semánticamente equivalente.
- `drizzle.__drizzle_migrations` no existe en Supabase, como se planeó. No se debe correr `pnpm db:migrate` contra ese proyecto sin reconciliar el historial.
- Los datos públicos de Supabase están vacíos: 0 usuarios, 0 membresías, 0 barberías, 0 admins, 0 invitaciones y 0 citas. Auth tiene 4 usuarios confirmados; los 4 han iniciado sesión y el último login fue el 2026-12-08 23:35 UTC. Por tanto las credenciales sí funcionan.
- `.env.local` sigue apuntando a `localhost:5433/cut`, no a Supabase. La app en local está usando PostgreSQL local, no la base del proyecto. En local hay 2 usuarios, 1 membresía, 2 barberías, 1 admin y 4 invitaciones; 2 de los 4 UUID de Auth coinciden con usuarios locales y solo 1 tiene membresía. Un usuario de Auth sin membresía entra a la pantalla neutral de `/panel`; no es un fallo de autenticación.
- Si se quiere que la app use Supabase, hay que cambiar `DATABASE_URL` por la cadena del pooler del proyecto. No se debe usar `pnpm db:seed` contra Supabase.

## Transaction pooler y `prepare`

- Supabase usa el puerto `6543` para el transaction pooler y `5432` para session pooler o conexión directa. Con transaction pooling no se pueden usar prepared statements por sesión.
- `src/db/connection-options.ts` expone `usesTransactionPooler(url)`. Los clientes de `src/db/index.ts`, `src/server/db.ts`, `scripts/seed.ts`, `scripts/admin-crear.ts` y `tests/helpers/test-db.ts` activan `prepare: false` solo cuando el puerto es `6543`.
- En local (`5433`) y en session pooler/directa (`5432`) se mantienen los prepared statements. La detección evita tener que recordar el flag al cambiar de entorno.

## Reset y bootstrap de Supabase

- El reset de datos de la app debe borrar solo las tablas de `public`, el esquema `drizzle` y los enums `estado`, `origen` y `rol`. No debe tocar `auth`, `storage` ni `extensions`.
- Después del reset se importa `esquema-supabase.sql` desde el SQL Editor de Supabase.
- Para poblar sin `pnpm db:seed`: crear un usuario en Supabase Auth (correo confirmado), iniciar sesión una vez para que `getSessionUser` cree la fila en `public.usuarios`, ejecutar `pnpm admin:crear <correo>` con `DATABASE_URL` apuntando a Supabase, entrar a `/admin/nueva`, crear la barbería y compartir la invitación del dueño. El dueño se registra desde la invitación y ya puede entrar al panel.
- `pnpm db:seed` es solo para la base local de demo; crea una barbería ficticia y no debe ejecutarse sobre el proyecto real.
- Si `DATABASE_URL` apunta a Supabase, `pnpm test` intentaría crear `cut_test` en ese servidor. Las pruebas deben seguir apuntando a PostgreSQL local o usar una variable separada antes de cambiar el entorno.

## Validación y saneamiento de `DATABASE_URL`

- `src/db/connection-options.ts` concentra `validateDatabaseUrl`/`assertValidDatabaseUrl` con una base Zod y `new URL()` para la estructura. Devuelve uniones discriminadas `{ ok: false, code, message }` y nunca incluye el valor de la cadena ni la contraseña en el mensaje.
- Se detectan antes de `new URL()` los defectos que el parser reporta de forma opaca (TypeError): corchetes de `[YOUR-PASSWORD]`, comillas, espacios, más de un `@` y caracteres sin codificar en las credenciales (`?`, `#`, `/`, `\` y `%` inválido). El caso real fue un `?` sin codificar en la contraseña: `new URL()` lo interpreta como inicio de query, deja el host vacío y lanza TypeError; postgres-js termina resolviendo un host inválido y la app reporta `ENOTFOUND`.
- Los hosts permitidos son PostgreSQL local (`localhost`, `127.0.0.1`, `[::1]`) o un pooler de Supabase (`*.pooler.supabase.com`). Un host directo de Supabase (`db.*.supabase.co`) se rechaza con un mensaje que pide la cadena del pooler. En el pooler, el puerto debe ser 5432 o 6543.
- `src/config/env.ts` valida `DATABASE_URL` al arrancar en runtime Node, pero omite la validación durante `phase-production-build` y en Edge: el build no debe depender de una cadena de base válida y Edge no abre conexiones. `next-env.d.ts` sigue siendo un artefacto que se restaura antes de commitear.
- `src/db/connection-errors.ts` sanea cualquier `postgres://`/`postgresql://...` a `postgresql://***`, busca `error.code` o `error.cause.code` y arma un mensaje único. `scripts/admin-crear.ts`, `scripts/seed.ts`, `drizzle.config.ts`, `src/db/index.ts` y `src/server/db.ts` usan `assertValidDatabaseUrl`; los scripts imprimen con `sanitizeConnectionError`.
- El objetivo es que el operador vea el código y la causa (`ENOTFOUND`, `ECONNREFUSED`) sin que la contraseña o la cadena completa aparezcan en la terminal, en logs ni en commits.

## Causa del login silencioso y upsert explícito

- La causa reproducible fue un proceso `next start` iniciado antes de corregir `.env.local`: conservaba la `DATABASE_URL` con el `?` sin codificar. `getSessionUser` atrapaba el error de conexión, lo descartaba y devolvía `null`; `requirePanelSession` interpretaba eso como falta de sesión y redirigía a `/login?next=/panel` sin mostrar ni registrar el fallo.
- `loginAction` ahora hace el upsert en `usuarios` antes de redirigir. Si el upsert falla, devuelve un error neutral y no redirige; el usuario vuelve a ver el formulario con un mensaje, no un bucle silencioso. El upsert sigue siendo idempotente y `getSessionUser` lo conserva como red de seguridad para sesiones ya existentes.
- Los errores de Supabase se registran solo con `code`, `status` y `message`; nunca con el correo ni la contraseña. Los errores de base posteriores al login se registran con `sanitizeConnectionError`, que enmascara la cadena. Esto convierte un fallo opaco en un mensaje visible y un log accionable.
- `next` se valida como ruta interna relativa y se rechazan `/login` y sus subrutas. El proxy y `requirePanelSession` solo mandan a `/login` cuando no hay usuario; `/login` no expulsa a usuarios autenticados, así que no existe un ciclo entre ambos.
- La comparación de proyecto se hace por ref, sin imprimir claves: el ref de `NEXT_PUBLIC_SUPABASE_URL` coincide con el de `DATABASE_URL`, y la anon key publishable responde a `/auth/v1/settings` (200 con key, 401 sin key).

## Rediseño público desde Stitch y disponibilidad en lote

- Las pantallas públicas de reserva, confirmación, cancelación, login e invitación se alinearon con los mockups de `docs/diseno/publico/` usando `PublicShell`, que aplica `.panel-theme` y reutiliza los tokens y componentes existentes. La guía visual se actualizó: el tema oscuro ya no es exclusivo del panel y `/admin`; la raíz `/` conserva el tema base. No se copió HTML de Stitch ni se agregó otro sistema de estilos.
- La reserva mantiene cuatro pasos (servicio, barbero, fecha, hora) con una barra de resumen fija en móvil. El logo se representa con las iniciales del negocio porque el modelo no tiene campo de logo. Se omitieron acciones que el producto no ofrece, como agregar la cita al calendario; la confirmación conserva WhatsApp y el enlace de cancelación.
- La confirmación y la cancelación usan `PublicCita`, que ahora incluye `direccion` y `clienteNombre` con un left join a `clientes`. Así las pantallas muestran datos reales sin consultas adicionales ni lógica nueva.
- `getAvailability` pasó de repetir barbería/servicio/barbero y de consultar cada día por separado a resolver la base una vez y cargar horarios, bloqueos y citas de todos los barberos en tres consultas. El total por petición quedó en **7 consultas**, tanto para un barbero concreto como para `"any"` con dos barberos; se verificó con el log `debug` de `postgres` y con `tests/availability-queries.test.ts`.
- `getDaysDataForBarbers` conserva las reglas anteriores: horarios y bloqueos globales (`barberoId = null`) aplican a cada barbero, las citas se filtran por barbero y los overrides de duración siguen usando `barbero_servicios` con la duración base como respaldo.
- La precarga del día siguiente es oportunista y no bloquea la respuesta. Cada carga lleva un identificador monotónico; si llega una respuesta vieja después de cambiar de día o de barbero, se descarta. No se cambió la validación de reservas, el honeypot, los permisos ni los Server Actions.
- El rediseño se limita a presentación y carga: `pnpm typecheck`, `pnpm lint`, `pnpm test --run` (30 archivos, 345 pruebas) y `pnpm build` pasan; el build no muestra rutas bloqueantes.

## Suscripciones, notas internas y detalle de barbería

- `suscripciones` tiene una fila por barbería (índice único `barberia_id`) y `notas_admin` guarda notas internas con autor, longitud entre 1 y 2000 caracteres y FK a `usuarios`. Ambas tablas llevan RLS habilitado sin políticas, igual que el resto: la frontera real de acceso sigue siendo el servidor y `src/server/tenant.ts`, no PostgREST.
- La migración `0007` incluye un backfill idempotente (`INSERT ... SELECT ... ON CONFLICT DO NOTHING`) para que toda barbería existente tenga una suscripción `prueba`/`pendiente`. La creación de barberías desde `/admin` inserta su suscripción dentro de la misma transacción; si el alta falla, no queda una suscripción huérfana.
- `ultimaActividad` se calcula como el mayor entre la última cita (`citas.inicio`) y la última membresía (`membresias.updated_at`). No hay tabla de sesiones ni `citas.created_at` fiable, así que no se inventa una fecha: si no hay ninguno de los dos datos, la actividad es `null` y la UI dice "sin actividad registrada". Una barbería se considera inactiva si no tiene actividad y su `createdAt` supera 14 días, o si su última actividad tiene más de 14 días.
- El dinero se edita en pesos en la UI y se convierte a centavos enteros con `parsePesosToCentavos`; la base guarda `monto_centavos` con check de no negativo. Un vencimiento capturado como `YYYY-MM-DD` se normaliza a `T23:59:59.000Z` para que el día completo siga vigente.
- Una suscripción vencida solo se marca: no cambia `barberias.activa` ni dispara suspensión automática. La decisión de suspender sigue siendo manual del administrador.
- Las consultas de administración devuelven solo agregados y metadatos de la barbería; no seleccionan `clientes`, nombres de clientes ni teléfonos. Las notas se auditan con `{ notaId }`, sin el texto, para que el contenido interno no termine en la auditoría.
- Incidente de operación: se ejecutó una vez `pnpm db:migrate` sin forzar `DATABASE_URL` local y tomó el valor de `.env.local` (pooler de Supabase); el comando falló con código 1. No se volvió a intentar contra Supabase. La migración se aplicó correctamente en local con `postgresql://cutuser:cutpass@localhost:5433/cut`. Como el historial de Drizzle no existe en Supabase, la migración `0007` debe aplicarse manualmente desde el SQL Editor; no se debe correr `pnpm db:migrate` contra el proyecto real sin reconciliar ese historial.

## Guarda de `db:migrate`

- El incidente de Fase E vino de que `drizzle.config.ts` carga `.env.local`, que apunta a Supabase. Para que no vuelva a pasar, `pnpm db:migrate` ya no invoca `drizzle-kit migrate` directamente: ejecuta `scripts/db-migrate.ts`, que resuelve `MIGRATE_DATABASE_URL` con valor por defecto `postgresql://cutuser:cutpass@localhost:5433/cut`.
- La resolución vive en `src/db/migrate-url.ts` como función pura y probable. Acepta solo hosts `localhost`, `127.0.0.1` y `[::1]`; cualquier otro host devuelve `{ ok: false, code: "HOST_NO_LOCAL" }`. Las cadenas inválidas devuelven `URL_INVALIDA`. Los mensajes nunca incluyen la cadena, la contraseña ni el host remoto.
- El script imprime solo el host local y aplica las migraciones con `drizzle-orm/postgres-js/migrator`, sin volver a leer `.env.local`. Si la guarda falla, termina con código 1 antes de abrir conexión.
- `db:generate` sigue usando Drizzle Kit y `.env.local` porque solo genera SQL y no conecta a la base. `db:studio` no se tocó.
- Supabase se actualiza pegando el SQL generado en el SQL Editor. Supabase está en la migración `0007`; para una migración nueva se corre `pnpm db:generate`, se revisa el archivo y se pega manualmente, sin ejecutar `pnpm db:migrate` contra el proyecto real.
- La validación de `DATABASE_URL` ahora revisa corchetes solo en las credenciales (`userInfo`), no en toda la cadena, para permitir hosts IPv6 locales como `[::1]` sin dejar de detectar `[YOUR-PASSWORD]`.

## Guardado unificado con borrador y barra fija en `/panel/marca`

- El formulario completo de Marca funciona como un solo borrador: logo pendiente
  (archivo nuevo o eliminación), color, descripción e Instagram. No hay
  guardados ni subidas por sección; las acciones existentes
  (`subirLogoAction`, `quitarLogoAction`, `actualizarMarcaAction`) se conservan
  sin cambios y solo se invocan desde `Guardar cambios`.
- La comparación vive en `src/lib/borrador.ts` y `src/lib/marca-borrador.ts`:
  los textos colapsan espacios (`trim` + espacios internos) y el hex se compara
  sin distinguir mayúsculas. Volver al valor guardado elimina los cambios. Un
  archivo de logo pendiente o marcar `Quitar logo` sobre un logo existente
  cuenta como cambio; `Quitar logo` sin logo guardado no.
- Orden de guardado: primero se prevalidan color, descripción e Instagram con
  las mismas funciones puras del servidor (sin subir el logo si los campos ya
  son inválidos). Después se ejecuta el paso de logo (subir el último archivo
  seleccionado o quitar el actual) y solo si tiene éxito se guardan los campos.
  Si el logo falla, no se llama a `actualizarMarca` y el error se muestra en el
  campo del logo conservando el borrador completo. La validación definitiva
  sigue siendo la del servidor (firma real de bytes, 2 MB, nombre generado,
  borrado del logo anterior, permisos y aislamiento por tenant).
- Si el logo se guarda pero fallan los campos, se informa el fallo sin perder
  las ediciones: el estado guardado actualiza solo el logo aplicado y el
  borrador conserva color/descripción/Instagram para reintentar. Al reintentar
  solo se guardan los campos, porque el logo ya quedó aplicado; si el fallo fue
  en el logo, se conserva el archivo pendiente y se reintenta la subida. No se
  hace rollback del logo porque Storage y la base no comparten transacción; la
  estrategia prioriza no escribir campos si el logo falla y no perder el
  borrador ante fallos parciales.
- La barra fija y el diálogo de salida se modelan con funciones puras
  (`estadoBarraGuardado`, `requiereConfirmacionSalida`,
  `estadoConfirmacionSalida`, `resultadoDecisionSalida`) para poder probarlas.
  El proveedor `UnsavedChangesProvider` (en `PanelShell`) registra el borrador
  activo; `NavLink` consulta `useUnsavedChanges` para barra lateral, barra
  inferior y `Más`, y el proveedor intercepta `popstate` con una entrada
  centinela del historial y `beforeunload` para cierre/recarga de pestaña. El
  diálogo es un `Dialog` en pantalla, nunca `alert`/`confirm`; `Regresar` sin
  cambios navega directo y con cambios usa el mismo diálogo.
- La vista previa del logo usa `URL.createObjectURL` local y se libera al
  cambiar el archivo, quitarlo o desmontar el componente; seleccionar varios
  archivos reemplaza el anterior y solo el último llega a guardarse.
- El patrón es genérico (`FormularioConBarra`, `useBorrador`, `BarraGuardado`)
  pero solo se cableó en `/panel/marca`; Servicios, Ajustes y Perfil quedan
  para después sin reescribir la barra. No se tocaron Supabase, despliegue,
  permisos ni reglas de negocio.

## Navegación móvil con drawer lateral agrupado

- La navegación del panel sigue teniendo una sola definición en
  `src/lib/navigation.ts`: `panelNavGroups(esDueno)` agrupa los ítems en
  Operación (Agenda, Servicios, Barberos, Horarios), Tu negocio (Marca, Avisos,
  Ajustes) y Cuenta (Perfil). El drawer añade Salir en Cuenta y `PanelShell`
  añade Inicio como acceso principal, por lo que sidebar de escritorio y drawer
  móvil comparten `PanelNavSections` y no existen listas duplicadas.
- La visibilidad por rol se resuelve en el servidor con `esDueno(context)` de
  `src/server/permissions.ts`; el cascarón recibe un booleano y la UI no hace
  comparaciones de rol nuevas. El barbero solo ve Agenda, Horarios y Perfil,
  más Inicio; las secciones de gestión (Servicios, Barberos, Marca, Avisos y
  Ajustes) quedan solo para el dueño.
- En móvil (<768 px) se retiró la hoja "Más": la cabecera muestra un botón ☰
  que abre `PanelMobileDrawer`, construido con el primitivo `Dialog` de
  `radix-ui` (no se agregó dependencia ni `sheet` nuevo). Radix aporta
  `role="dialog"`, foco atrapado y devuelto, Escape, clic en overlay, bloqueo
  del scroll del fondo y cierre con la X. La barra inferior conserva cuatro
  accesos para el dueño (Inicio, Agenda, Servicios, Horarios) y tres para el
  barbero (Inicio, Agenda, Horarios), con `NavLink` y la barra de progreso de
  `NavigationFeedback`.
- El drawer usa `NavLink`, por lo que con cambios pendientes muestra el
  diálogo de `UnsavedChangesProvider` antes de navegar. `onNavigate` (que cierra
  el drawer) se ejecuta dentro de la acción confirmada: si se cancela, el
  drawer permanece abierto y no se pierde el borrador.
- La animación es CSS puro: overlay con `overlay-in`/`overlay-out` (180/160 ms)
  y panel con `drawer-in`/`drawer-out` (220/180 ms) usando el easing
  `cubic-bezier(0.22, 1, 0.36, 1)`; `prefers-reduced-motion` las desactiva.
- Pruebas puras en `tests/navigation.test.ts` cubren grupos e ítems por rol,
  Inicio, barra móvil y ausencia de ítems/claves/hrefs duplicados. No se
  cambiaron Server Actions, permisos, validaciones ni lógica de negocio.

## Componentes base: selects, calendarios y alertas con diseño propio

### Dependencias nuevas y justificación

- `sonner@^2.0.8`: toasts accesibles y tematizables con CSS, sin montar
  un sistema propio de avisos. Se limitó su API a `toast.success/error/
  warning/info` desde componentes cliente existentes.
- `react-day-picker@^10.0.3`: calendario con navegación por teclado,
  localización española (semana desde lunes con `weekStartsOn={1}`),
  modificadores `today`/`selected`/`disabled` y zona horaria explícita
  (`timeZone`). Construirlo a mano duplicaría la rejilla de meses con
  focos y flechas.
- `Select`, `Popover` y `AlertDialog` salen del paquete `radix-ui`
  (`^1.8.1`) ya presente (lo usan `Dialog` y `Slot`): no se agregó
  ninguna dependencia `@radix-ui/react-select` suelto. Esta decisión
  sustituye a la del Prompt 6 ("`Select` es un `<select>` nativo
  estilizado para evitar dependencias adicionales").

### Selects

- `src/components/ui/select.tsx` expone los primitivos de shadcn sobre
  Radix con tokens del panel: trigger e ítems `min-h-11` (44 px),
  `ChevronDown`, ítem marcado con `bg-brand-muted` y `Check`, foco
  visible con `ring`. El contenido se portaliza, así que lleva
  `panel-theme` (mismo criterio que los `DialogContent` del panel).
- Radix no admite valores de ítem vacíos. Los sitios que antes usaban
  `value=""` ("Todos", "Elige un barbero") usan centinelas (`__todos`,
  `__ninguno`) mapeados en el `onValueChange` a `""`/`undefined`; los
  filtros GET de `/admin` envían el centinela y `leerFiltros` ya lo
  descarta por no estar en la lista de estados/planes/vistas.
- Con `name`, Radix mantiene un `<select>` oculto sincronizado
  («BubbleInput»): el valor viaja en el formulario y `disabled` lo
  omite, igual que el nativo que reemplaza (relevante para
  `pasoAgendaMin` en Ajustes/Barberos). En `/admin` los filtros se
  aislaron en el componente cliente `FiltroSelect` porque la página
  es de servidor y el formulario es GET.

### Fechas y horas: "hoy" en la zona de la barbería

- `DatePicker` exige la prop `hoy` ("YYYY-MM-DD") y nunca calcula la
  fecha con el reloj del navegador. Cada página de servidor la pasa ya
  calculada con `utcToLocal(new Date(), barberia.timezone)` de
  `src/lib/time.ts` (agenda, avisos, detalle admin) o reutiliza el
  `fechaHoy` del resumen de Inicio, que nace de la misma conversión.
  El instante `new Date()` es solo el "ahora" universal; el día
  calendario sale de la zona indicada.
- Los componentes trabajan solo con cadenas: "YYYY-MM-DD" se convierte
  a Date al mediodía UTC (`fechaTextoAFechaUtc`, mismo patrón que
  `src/lib/agenda.ts`) y el calendario corre con `timeZone="UTC"`, así
  ningún navegador desplaza el día por su propio offset. Las horas son
  "HH:mm" alineadas al paso con `generarHorasPorPaso` de
  `src/lib/pickers.ts`.
- `TimePicker` usa el paso resuelto del barbero seleccionado en los
  flujos de agenda (servidor: `resolverParametrosBarbero` por barbero,
  mapa `pasoPorBarbero`), el de la barbería en bloqueos y el
  `pasoAgendaMin` ya propalado en Horarios. Es solo presentación: el
  servidor sigue validando alineación y traslapes como antes.
- En móvil el `DatePicker` se abre como hoja inferior con `Dialog`
  (mismo patrón que la cancelación pública anterior); en escritorio,
  como `Popover`. La lógica pura vive en `src/lib/pickers.ts` y se
  cubre en `tests/pickers.test.ts` (validez de calendario, ida y vuelta
  al mediodía UTC, "hoy" por zona con DST, rangos inclusivos y
  rejillas por paso).

### ConfirmDialog y toasts

- `ConfirmDialog` (`src/app/_components/confirm-dialog.tsx`) envuelve
  `AlertDialog`: el `Action` de Radix no cierra solo; el cierre lo
  decide el resultado de `onConfirm` (`false` = quedarse abierto, p.
  ej. tras un error anunciado con toast). `cerrarAlConfirmar={false}`
  se usa solo en `UnsavedChangesProvider`, donde `decidir()` ya cambia
  `open` y un segundo cierre se interpretaría como "seguir editando".
  Reemplaza los cuatro `window.confirm` residuales y las
  confirmaciones en dos pasos de la agenda, avisos, archivado de
  servicio/barbero, logo, cancelación pública y salida sin guardar.
  Quitar un bloqueo no tenía confirmación previa y no se le agregó una.
- Sonner se monta una sola vez por cascarón (`AppToaster` en
  `PanelShell`, `AdminShell` y `PublicShell`, siempre dentro de
  `.panel-theme`). `mobileOffset` lo eleva `8rem + safe-area` sobre el
  borde inferior (barra inferior 3.5rem + barra de guardado) y el
  `offset` de escritorio lo deja sobre la barra de guardado. Los
  mensajes de campo con `role="alert"` se conservan; el toast
  complementa en "guardado", "copiado" y errores de acción.
- Las animaciones de select/popover/alert-dialog reutilizan los
  keyframes `dialog-in`/`dialog-out` existentes, que animan la
  propiedad `scale` (no `transform`, que Radix usa para posicionar), y
  se desactivan con `prefers-reduced-motion` en `globals.css`.
- Alcance: solo presentación. No se tocaron Server Actions, permisos,
  validaciones ni consultas; `Suspense` + `await connection()` se
  conservan intactos. El cableado nuevo es de props de servidor a
  cliente (`hoy`, `pasoPorBarbero`) ya calculadas con las funciones
  puras existentes.

## Guardado unificado en Ajustes, Perfil y Servicios

- Ajustes y Perfil reutilizan `FormularioConBarra`/`useBorrador` igual que
  Marca (un solo botón de guardado: el de la barra fija; `Regresar` navega
  a `/panel`). Las Server Actions no cambian: cada borrador construye el
  mismo `FormData` de antes y llama a `actualizarAjustesAction` /
  `actualizarPerfilAction` / `actualizarServicioAction` desde el cliente,
  con los errores ya traducidos por esas acciones. Los toasts de guardado
  y error salen del propio `useBorrador`; se retiraron los efectos
  locales de toast que Ajustes, Perfil y Servicios tenían con
  `useActionState`.
- Comparación pura por formulario en `src/lib/ajustes-borrador.ts`,
  `src/lib/perfil-borrador.ts` y `src/lib/servicio-borrador.ts` (mismo
  patrón que `marca-borrador.ts`, funciones `guardar*Borrador` que no
  llaman a la acción si no hay diferencias y devuelven el borrador como
  nuevo estado guardado). Normalización: textos con espacios colapsados
  (`normalizarEspacios`), teléfono sin separadores de formato en Ajustes,
  números por valor (`normalizarNumeroBorrador`: "015" = "15") y precio de
  servicio en centavos enteros (`parsePesosToCentavos`/`sonPreciosIgualesBorrador`).
  Revertir un campo al valor guardado deja `hayCambios = false`, así que
  la barra oculta "Guardar cambios" y el proveedor no bloquea la salida.
- Servicios es una lista, por eso cada edición vive en
  `ServicioEditarDialog`: un `Dialog` por servicio con `useBorrador` y
  `BarraGuardado variante="estatica"` (nueva variante opcional de la barra:
  sin `fixed`, con `etiquetaRegresar` configurable; el comportamiento por
  defecto "fija" no cambia) y etiqueta "Cerrar". Cerrar con cambios
  (X, Escape, clic fuera o "Cerrar") abre `ConfirmDialog` con
  `estadoConfirmacionSalida` (Seguir editando / Descartar cambios);
  guardar con éxito cierra el diálogo desde la propia función de guardado.
  El alta de servicio conserva su formulario y botón propios, y
  activar/desactivar/archivar siguen siendo acciones inmediatas en la
  tarjeta (archivar ya pedía confirmación). El aviso existente de
  `horariosDesalineados` (Barberos) no se tocó: sigue en pantalla y con
  toast `warning`.
- `UnsavedChangesProvider` cubre también el diálogo abierto: registra el
  borrador de la edición en curso, así que `beforeunload`, el botón atrás
  y la navegación del panel confirman la salida igual que en Marca;
  descartar restaura el borrador antes de salir o de cerrar.
- Pruebas puras en `tests/borradores-formularios.test.ts` (14): igualdad y
  reversión sin cambios, normalización de espacios, teléfono, números y
  precio en centavos por formulario, y que `guardar*Borrador` no llama a
  la acción sin diferencias ni tras un error. No se tocaron validaciones,
  permisos ni acciones del servidor.

## Fase D: Promociones y tarjeta de lealtad (módulo opcional)

### Seguridad y puerta del módulo

- Permisos nuevos en `src/server/permissions.ts`: `lealtad.configurar`
  (solo dueño), `lealtad.sellar` y `lealtad.canjear` (dueño y barbero solo
  sobre su propio barbero, como `agenda.gestionar`). `barberiaId` y `rol`
  salen de `getSessionContext()`; ningún input del cliente los aporta.
- El módulo está activo solo si `lealtad_config.activa` **y** la fila
  `barberia_modulos` (`lealtad`) están activas (`getLealtadConfigActiva` en
  `src/server/queries/lealtad.ts`); si falta cualquiera, el servidor
  rechaza sellar/canjear con `LEALTAD_APAGADA` y nada se muestra en la
  página pública ni en la agenda. Guardar desde el panel sincroniza ambas
  banderas en la misma transacción; apagar conserva configuración, sellos
  y canjes. Sin backfill: las barberías existentes arrancan sin filas.
- Todo se filtra por `id` y `barberiaId` con `tenantFilter` y FKs
  compuestas; lo ajeno responde `NO_ENCONTRADO` (oculto al barbero con
  `codigoDenegado`). Validación con Zod + reglas puras de
  `src/lib/lealtad.ts`; errores tipados `{ ok: false, code }`.
- El cliente ve su tarjeta solo con el enlace privado
  `/tarjeta/[token]`: `randomBytes(32)` en base64url al reservar (cookie
  `httpOnly` `cut_tarjeta_token`, igual que el token de cancelación) y en
  BD solo el hash SHA-256 (`lealtad_tarjetas_acceso`). Nunca se busca por
  teléfono o nombre. Cada reserva rota el enlace (un solo hash vigente por
  barbería/cliente). La página pública muestra solo el nombre de pila. El
  admin de plataforma no consulta tarjetas ni datos de clientes: sus
  consultas agregadas no cambiaron y una prueba serializa resumen y
  detalle verificando que no aparecen nombre, teléfono ni sellos.

### Esquema (migración 0009)

- `lealtad_config` (PK `barberia_id`): `activa`, `meta_cortes` (check
  2–50), `premio_tipo` (enum), `premio_servicio_id` (FK compuesta a
  servicios) o `premio_porcentaje` (1–100) con check de coherencia según el
  tipo, `premio_texto` (máx. 80), `servicios_cuentan` (enum),
  `color_tarjeta` (hex) e `icono_sello` (lista cerrada por check).
- `lealtad_servicios`: PK `(barberia_id, servicio_id)`, FKs a la barbería,
  a su configuración y al servicio; solo se llena en modo
  `seleccionados`.
- `lealtad_sellos`: `cita_id` UNIQUE (sellar es idempotente), `canje_id`
  nullable y FKs compuestas `(id, barberia_id)` a clientes, citas y canjes.
- `lealtad_canjes`: `cita_id` UNIQUE (un premio por cita), `canjeado_por`
  (usuario que canjeó, siempre un miembro autenticado), `sellos_usados` y
  snapshot del premio y de los totales antes/después; el
  `premio_servicio_id` del snapshot no lleva FK para sobrevivir a cambios
  del catálogo.
- `lealtad_tarjetas_acceso`: PK `(barberia_id, cliente_id)`, `token_hash`
  único. RLS habilitado sin políticas en las cinco tablas (mismo criterio
  que el resto: la frontera de tenant es el servidor). La migración
  `0009_nervous_bastion.sql` agrega además los únicos compuestos
  `servicios_id_barberia_unique` y `citas_id_barberia_unique` que exigen
  las FK compuestas (índices creados antes que las FK en el SQL).
  **Supabase sigue en la migración 0008**: el SQL exacto de la 0009 va en
  la bitácora de esta fase para pegarlo; no se corrió
  `db:migrate` contra Supabase.

### Sellar, revertir y canjear

- Sellar ocurre dentro de la transacción de `marcarEstadoCita` al pasar a
  `completada`: si el módulo está activo, el cliente existe y algún
  servicio de la cita cuenta (`todos` o está en `lealtad_servicios`), se
  inserta el sello con conflicto ignorado por `cita_id`. Si la cita vuelve
  de `completada` a `confirmada`, su sello **no canjeado** se elimina en la
  misma transacción; si ya fue canjeado, la transacción aborta con
  `LEALTAD_YA_CANJEADO` y el estado no cambia. Marcar `no_asistio` nunca
  sella.
- Progreso = sellos con `canje_id IS NULL` del cliente contra la meta
  vigente (`progresoLealtad` puro). Cambiar `meta_cortes` no toca sellos
  ni canjes: con 7 sellos y meta bajada a 5 el cliente queda listo; los
  sellos extra tras un canje se conservan para el siguiente premio.
- Canje en una transacción con la fila del cliente bloqueada
  (`FOR UPDATE`): revalida la puerta del módulo, que la cita premiada siga
  `confirmada` y sin canje previo, toma exactamente `meta_cortes` sellos
  sin canjear (los más antiguos, bloqueados), inserta el canje con
  snapshot, marca esos sellos y deja la cita con el total premiado (0 en
  servicio gratis; porcentaje con redondeo a centavos). Dos canjes
  simultáneos del mismo cliente se serializan en el bloqueo del cliente:
  exactamente uno gana; el resto responde `LEALTAD_SIN_SELLOS` o
  `LEALTAD_YA_CANJEADO`.
- Sin puntos por monto, sin perfiles con login de cliente, sin
  recordatorios ni despliegue. El flujo de reserva no cambió salvo crear
  el acceso privado de la tarjeta cuando el módulo está activo (sin
  módulo no se escribe nada de lealtad al reservar).

### Rediseño visual de `/panel/promociones`

- Solo presentación: mismas acciones, borrador y validaciones de Fase D.
  La pantalla abre con la fila de módulos como tarjetas ("Tarjeta de
  lealtad" con su estado; "Precios temporales" atenuada con
  "Próximamente"), pensada para sumar módulos sin rediseñar. Apagada, un
  único hero (regalo con halo de acento, tres pasos con icono, botón
  "Activar tarjeta") lleva la vista previa **dentro**, etiquetada "Así la
  verán tus clientes" y apenas inclinada (`-rotate-1`, sombra), para que
  se lea como ejemplo y no como estado real.
- Activa: el interruptor sale de la primera tarjeta a un encabezado de
  sección "Tarjeta activa"; apagar pide `ConfirmDialog` ("Tus datos se
  conservan") y solo cambia el borrador — el apagado surte efecto al
  guardar con la barra unificada. La vista previa va arriba en móvil y
  sticky a la derecha en escritorio (dos columnas `>=768px`).
- Controles nuevos, todos de 44px con foco visible y ARIA: meta en chips
  `aria-pressed` (5/8/10/15/Otro con campo 2–50), premio y servicios-que-
  cuentan como conmutadores `radiogroup`/`radio` de dos opciones,
  servicios seleccionados como botones `role="checkbox"` con caja propia,
  paleta en círculos con anillo y rejilla de iconos dibujados con el
  propio icono de sello. Cada campo lleva ayuda breve; la barra de
  guardado unificada no tapa la inferior (es fija sobre ella) y el
  desplazamiento móvil de Sonner subió a
  `env(safe-area-inset-bottom) + 8.75rem` para que ningún toast quede
  bajo la barra inferior ni la de guardado en esta pantalla.
- `TarjetaLealtad`: radio de 20px, degradado `color → color-mix(color 45%,
  fondo)` con brillo radial, sellos de 44/48px con transición, premio
  final con borde de acento y regalo en círculo, barra de progreso fina
  (`progressbar` con valores), pastilla "X de N" y variantes
  vacía/en progreso/completa ("¡Premio listo!" con destello lento
  `premio-destello`). Animaciones desactivadas con
  `prefers-reduced-motion`. El esqueleto de Promociones imita la forma
  real (fila de módulos + vista previa + tarjetas).
