<!--
  Al desplegar una demo pública o generar capturas, agregarlas aquí arriba:
  - URL de demo en vivo
  - Captura de la reserva pública (/[slug]) y del panel (/panel)
-->

# Cut — SaaS de reservas para barberías

**Plataforma multi-tenant para que una barbería publique su página de reservas, gestione su agenda, servicios, barberos y horarios, y administre su negocio desde un panel — mientras la plataforma se opera desde un panel de administración separado.**

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL 16 · Drizzle ORM · Supabase Auth/Storage · Vitest

> Una barbería reserva en `cut.com/<slug>` sin registrarse. El dueño y cada barbero entran a su panel con su propia cuenta. La plataforma da de alta barberías, define planes y registra auditoría de cada acción administrativa.

---

## El problema que resuelve

Una barbería pierde clientes por teléfono: nadie contesta cuando el barbero trabaja, las citas se cruzan y las cancelaciones llegan por WhatsApp sin control. Cut digitaliza ese flujo completo en un solo sistema:

- **El cliente** ve la página pública de su barbería, elige servicio, barbero, fecha y hora, y reserva en cuatro pasos sin crear cuenta.
- **El negocio** nunca vende el mismo horario dos veces, ni siquiera con dos clientes reservando en el mismo segundo.
- **El dueño** controla servicios, precios, horarios, marca y avisos de su local.
- **Cada barbero** ve solo su agenda y puede operar sobre sus propias citas.
- **La plataforma** (quien vende el SaaS) da de alta barberías por invitación, cobra planes y audita todo.

## Funcionalidades por rol

### Cliente — página pública (`/[slug]`)

- Reserva en 4 pasos con resumen fijo: servicio → barbero (o "cualquiera disponible") → fecha y hora → datos y confirmación.
- Disponibilidad real en vivo: horarios laborales, descansos, bloqueos, paso de agenda, buffer entre citas, antelación mínima y anticipación máxima configurable por barbería y por barbero.
- Confirmación con enlace privado de cancelación (`/cancelar/[token]`) y botón de WhatsApp con mensaje prellenado.
- Página con la marca de cada barbería: logo, color de acento, descripción e Instagram, más avisos vigentes (por ejemplo "cerramos el lunes").
- Anti-abuso: honeypot y rate limiting en la reserva pública.
- Tarjeta de lealtad opcional por barbería: el cliente consulta sus sellos con un enlace privado (`/tarjeta/[token]`), nunca buscando por teléfono.

### Dueño — panel del negocio (`/panel`)

- **Inicio:** citas de hoy, ingresos estimados, próxima cita, citas de la semana y primeros pasos de configuración.
- **Agenda:** vista día/semana, cita manual, cambio de estado, notas, reprogramación, cancelación por negocio y bloqueos de fechas/horas.
- **Servicios:** alta y edición con precio y duración, overrides de precio/duración por barbero, activar/archivar sin borrar el histórico.
- **Barberos:** CRUD completo, asignación de servicios, descanso y paso de agenda por barbero, e invitaciones con enlace de un solo uso para que cada barbero tenga su usuario.
- **Horarios:** semana laboral por barbero, con copia desde otro barbero y aviso de citas que quedan fuera del nuevo horario (sin cancelarlas en silencio).
- **Marca:** logo (validado por firma real de imagen, máx. 2 MB, sin SVG), color de acento con validación de contraste, descripción e Instagram.
- **Avisos:** textos informativos con vigencia por fechas que se muestran en la página pública sin bloquear reservas.
- **Promociones:** módulo opcional de lealtad (apagado por defecto) — sellos por cita completada y canje transaccional del premio, con vista previa en vivo.
- **Ajustes:** paso de agenda, buffer, antelación, anticipación máxima y plazo de cancelación.

### Barbero — panel acotado por permisos

Ve solo **su** agenda, sus horarios, sus bloqueos y su perfil. Nunca ve datos de otra barbería ni de otros barberos; los recursos ajenos responden `NO_ENCONTRADO` sin revelar que existen.

### Plataforma — administración (`/admin`, solo administradores)

- Dashboard con barberías activas, pendientes, suspendidas, por vencer y vencidas, búsqueda y filtros por estado/plan.
- Alta de barberías en una sola transacción (barbería + barbero inicial + suscripción + invitación del dueño con enlace de un solo uso). **No hay registro público**: toda cuenta nace de una invitación válida.
- Detalle por barbería: plan, pago y vencimiento editables, métricas agregadas, notas internas y su auditoría. Las consultas administrativas nunca exponen nombre ni teléfono de clientes.
- Suspensión/reactivación de barberías y línea de tiempo de auditoría de cada acción.

## Cómo está construido (lo interesante si evalúas mi perfil)

### Aislamiento multi-tenant de verdad

- `barberiaId` y `rol` salen **siempre** del servidor (`getSessionContext()` en `src/server/session.ts`), nunca del cliente. Ninguna acción acepta el tenant por parámetro, formulario o cookie.
- Todo acceso a datos pasa por el helper de tenant (`src/server/tenant.ts`) y cada lectura/escritura filtra por `id` **y** `barberiaId`.
- La base lo refuerza: FKs compuestas `(id, barberia_id)` impiden que una cita mezcle barbero o cliente de otra barbería, RLS habilitado en todas las tablas sin políticas para `anon`/`authenticated` (la app accede solo desde servidor).
- Matriz de permisos centralizada en `src/server/permissions.ts` (`puede`, `esDueno`, `esBarbero`): una sola fuente de autorización.

### Anti-doble-reserva garantizado por la base

- Constraint de exclusión en PostgreSQL: `EXCLUDE USING gist (barbero_id WITH =, tstzrange(inicio, fin, '[)') WITH &&) WHERE estado IN ('confirmada','completada')`, con la extensión `btree_gist`.
- Ante concurrencia real (clientes reservando el mismo hueco a la vez), la constraint decide: exactamente una reserva gana y las demás reciben el error tipado `SLOT_TOMADO`. Probado con inserciones simultáneas en la suite de integración.
- La disponibilidad se calcula en lote —**7 consultas por petición**, incluida la opción "cualquier barbero"— y la creación de citas tiene un núcleo único (`src/server/bookings/core.ts`) compartido por reserva pública, cita manual y reprogramación.

### Motor de disponibilidad puro

- `src/lib/availability/`: cálculo de horarios disponibles sin base de datos ni reloj (`now` inyectable), intervalos semiabiertos `[inicio, fin)`, buffer aplicado al slot candidato, bloqueos y citas existentes excluidos, y unión multi-barbero que asigna al menos ocupado respetando el orden.
- Todo el dinero en **centavos enteros**; toda fecha en `timestamptz`; la conversión de zona horaria pasa solo por `src/lib/time.ts` (IANA real con `date-fns-tz`, DST incluido: casos verificados en `America/Mexico_City` y `America/New_York`).
- Errores de negocio como tipos discriminados `{ ok: false, code }`, sin excepciones de control de flujo. Sin `any` ni `@ts-ignore`.

### Seguridad

- Tokens de cancelación, invitación y tarjeta con 32 bytes aleatorios; en la base solo se guarda el **hash SHA-256**. El token de confirmación viaja en cookie `httpOnly`.
- Invitaciones de un solo uso y 7 días de vigencia, aceptadas en transacción con `FOR UPDATE`: dos aceptaciones simultáneas del mismo enlace dejan un solo ganador (probado en concurrencia).
- Registro cerrado: `signUp` solo existe dentro del flujo de invitación, validando el token contra la base antes de crear la cuenta.
- `DATABASE_URL` validada con Zod + `new URL()` al arrancar; los errores de conexión se enmascaran y nunca imprimen la cadena ni la contraseña. Los secretos nunca se commitean (`.env.local` fuera de git).

### Interfaz

- Tema oscuro propio ("Navaja & Estilo") con tokens acotados por clase, Inter, iconos Lucide y acentos azul cobalto/rojo carmesí; cada barbería puede teñir su página pública con su color de marca validado por contraste.
- Mobile-first: drawer lateral agrupado por rol, barra inferior, objetivos táctiles de 44 px, esqueletos con la forma de cada pantalla, animaciones CSS que respetan `prefers-reduced-motion`.
- Componentes propios reutilizables: `Select` (Radix), `DatePicker`/`TimePicker` (el "hoy" siempre en la zona horaria del negocio, calculado en servidor), `ConfirmDialog`, toasts Sonner que nunca tapan la barra inferior ni la de guardado, y formularios con borrador + barra de guardado que confirman antes de descartar cambios.

## Stack

| Capa | Tecnología |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Cache Components, Partial Prerender) + React 19 |
| Lenguaje | TypeScript 5, tipado estricto |
| Estilos/UI | Tailwind CSS v4, Radix UI, Lucide, Sonner, `motion` (solo contadores) |
| Base de datos | PostgreSQL 16 + Drizzle ORM (`drizzle-kit` para migraciones) |
| Auth y archivos | Supabase Auth (`@supabase/ssr`) y Supabase Storage (logos) |
| Validación | Zod 4 |
| Fechas | `date-fns-tz` (zonas IANA reales) |
| Pruebas | Vitest contra PostgreSQL real en Docker (base `cut_test` recreada en cada corrida) |

## Rutas principales

| Ruta | Qué es |
| --- | --- |
| `/` | Portada informativa |
| `/[slug]` | Reserva pública de una barbería (ej. `/demo` con el seed) |
| `/[slug]/cita/confirmada` | Confirmación de la cita (lee el token de la cookie) |
| `/cancelar/[token]` · `/tarjeta/[token]` | Cancelación y tarjeta de lealtad por enlace privado |
| `/login` · `/invitacion/[token]` · `/registro` | Acceso solo por invitación |
| `/panel/*` | Inicio, agenda, servicios, barberos, horarios, marca, avisos, promociones, ajustes, perfil |
| `/admin/*` | Plataforma: barberías, alta, detalle/suscripciones, auditoría |

## Ejecutar en local

Requisitos: Node.js 20+, pnpm, Docker Desktop.

```powershell
docker compose up -d        # PostgreSQL 16 en localhost:5433 (base "cut")
pnpm install
Copy-Item .env.example .env.local   # completar con tus valores (ver abajo)
pnpm db:migrate              # migraciones solo contra PostgreSQL local (guardado)
pnpm db:seed                 # barbería demo "Barbería Demo" en /demo (solo local)
pnpm dev                     # http://localhost:3000/demo
```

La demo pública (`/demo`: barberos Carlos y Miguel; servicios Corte $150, Barba $80, Corte + Barba $200; horarios lunes a sábado 10:00–14:00 y 15:00–20:00) funciona solo con Docker y el seed, sin iniciar sesión.

El panel y `/admin` usan Supabase Auth: crea tu proyecto en [supabase.com](https://supabase.com), pega la URL y la anon key en `.env.local` (y `SUPABASE_SERVICE_ROLE_KEY` solo en servidor si vas a subir logos). Primer acceso de plataforma: crea un usuario en Supabase Auth, inicia sesión una vez para que exista su fila en `usuarios`, ejecútalo con `DATABASE_URL` apuntando a tu proyecto (`pnpm admin:crear <correo>`), entra a `/admin/nueva`, crea la barbería y comparte el enlace de invitación del dueño. El acceso es solo por invitación: no hay registro público.

Variables de entorno (ver `.env.example`):

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | PostgreSQL de la app (local en Docker o pooler de Supabase) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Auth de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor: subir/quitar logos en Storage. Nunca con prefijo `NEXT_PUBLIC_` |

Notas de entorno: las pruebas usan `TEST_DATABASE_URL` o `localhost:5433/cut_test` y se niegan a correr fuera de una base local terminada en `_test`; `pnpm db:migrate` y `pnpm db:seed` tienen la misma guarda local. En Supabase, las migraciones se aplican pegando el SQL generado en el SQL Editor, nunca con `db:migrate`.

## Verificación

```powershell
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint
pnpm test --run  # Vitest contra cut_test (Docker debe estar arriba)
pnpm build       # next build
```

La suite incluye pruebas unitarias puras (motor de disponibilidad, zona horaria, dinero, borradores, pickers) y de integración contra PostgreSQL real: aislamiento multi-tenant, concurrencia de reservas e invitaciones, permisos por rol, constraints y FKs del esquema.

## Estructura del repo

```
src/
  app/            # rutas: (public)/[slug], panel/, admin/, login, invitacion, cancelar, tarjeta
  server/         # lógica de negocio pura: actions, queries, bookings/core, permissions, tenant, session
  lib/            # helpers puros: availability/, time, money, phone, pickers, borradores…
  db/             # esquema Drizzle (src/db/schema) y migraciones (src/db/migrations)
  components/ui/  # primitivos propios (Select, DatePicker, TimePicker, Button…)
tests/            # unitarias + integración contra PostgreSQL
scripts/          # seed demo, alta de admins, migración local guardada
docs/             # bitácora, decisiones de arquitectura, guía visual y mockups de diseño
```

## Proceso de trabajo

Este repo se desarrolló de forma incremental y documentada, prompt a prompt:

- [`docs/bitacora.md`](docs/bitacora.md) — qué se hizo en cada etapa y cómo verificarlo.
- [`docs/decisiones.md`](docs/decisiones.md) — el porqué de cada decisión de arquitectura.
- [`docs/guia-visual.md`](docs/guia-visual.md) — sistema de diseño: tokens, componentes base y reglas de interfaz.
- [`docs/diseno/`](docs/diseno/) — mockups de referencia desde los que se construyeron las pantallas.

## Estado y limitaciones conocidas

- **Estado:** MVP funcional completo — reserva pública, panel de dueño/barbero, administración de plataforma, marca, avisos, suscripciones y módulo opcional de lealtad. Sin demo pública desplegada enlazada por ahora; la vía de prueba es la demo local de arriba.
- Recordatorios automáticos por WhatsApp: pendientes (hoy el botón manual con mensaje prellenado; la columna y el diseño quedaron preparados para automatizarlos con n8n).
- Rate limiting en memoria: suficiente para una instancia; debe pasar a una solución distribuida antes de producción multi-instancia.
- Invitaciones por enlace para copiar y compartir: sin envío automático por correo/WhatsApp ni limpieza programada de expiradas.
- En Supabase, la migración `0009` (lealtad) está aplicada en local y su SQL exacto está en la bitácora: hay que pegarla en el SQL Editor antes de activar el módulo en producción.
