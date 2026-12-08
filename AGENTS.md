# AGENTS.md

## Reglas permanentes del proyecto

1. **Antes de empezar cualquier tarea**, lee `docs/bitacora.md` y `docs/decisiones.md` para conocer qué existe y cómo se hizo. No reconstruyas ni dupliques lo que ya está hecho.
2. **Antes de tocar cualquier interfaz**, lee `docs/guia-visual.md` y reutiliza sus componentes.
3. **Después de terminar cualquier tarea**, agrega una entrada a `docs/bitacora.md` en el formato definido y actualiza la sección "Estado actual".
4. Reglas del proyecto:
   - `barberiaId` y `rol` salen siempre de `getSessionContext()` en el servidor, nunca del cliente.
   - Todo acceso a datos pasa por el helper de tenant (`src/server/tenant.ts`).
   - El dinero se representa en centavos enteros.
   - Las fechas usan `timestamptz` y la conversión de zona horaria pasa solo por `src/lib/time.ts`.
   - La lógica de negocio vive en `src/server/` como TypeScript puro y probable.
   - Los errores se modelan como tipos discriminados `{ ok: false, code }`.
   - Sin `@ts-ignore` ni `any`.
   - El texto de interfaz va en español.
5. Nunca declares algo terminado sin pegar la salida real de `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build`.
6. Nunca imprimas ni commitees secretos. `.env.local` no se trackea.
7. Entorno: Windows/PowerShell, pnpm y PostgreSQL en Docker en el puerto 5433.

## Flujo de verificación

```powershell
docker compose up -d
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

La base de pruebas `cut_test` se recrea automáticamente en `tests/global-setup.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
