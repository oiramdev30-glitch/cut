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

## Próximos pasos pendientes
- Autenticación / sesión y obtención real de `barberiaId` por tenant.
- UI de agenda y flujo de reservas.
