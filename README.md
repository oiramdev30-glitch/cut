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

### 3. Cargar datos de demostración (opcional)
```bash
pnpm db:seed
```

### 4. Desarrollar en modo local
```bash
pnpm dev
```

### 5. Ver documentación Drizzle Studio
```bash
pnpm db:studio
```

### 6. Generar nuevas migraciones
```bash
pnpm db:generate
```

### 7. Verificar tipoTypeScript
```bash
pnpm typecheck
```

### 8. Lint
```bash
pnpm lint
```

### 9. Ejecutar pruebas
```bash
pnpm test
```