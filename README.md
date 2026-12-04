# cut - SaaS multi-tenant gestión de citas barberías

## Levantar el proyecto localmente

### 1. Iniciar Docker (PostgreSQL)
```bash
docker compose up -d
```

### 2. Aplicar migraciones de base de datos
```bash
pnpm db:migrate
```

### 3. Desarrollar en modo local
```bash
pnpm dev
```

### 4. Ver documentación Drizzle Studio
```bash
pnpm db:studio
```

### 5. Generar nuevas migraciones
```bash
pnpm db:generate
```

### 6. Verificar tipoTypeScript
```bash
pnpm typecheck
```

### 7. Lint
```bash
pnpm lint
```

### 8. Ejecutar pruebas
```bash
pnpm test
```