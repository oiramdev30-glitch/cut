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

## Próximos pasos pendientes
- Autenticación / sesión y obtención real de `barberiaId` por tenant.
- Panel del dueño: agenda, bloqueos y cancelación por negocio.
- Reemplazar el rate limiting en memoria por una solución distribuida antes de producción.
