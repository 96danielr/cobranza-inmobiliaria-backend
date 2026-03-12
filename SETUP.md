# Setup de Base de Datos

## Opción 1: Usando Docker (Recomendado)

1. Instalar Docker Desktop si no está instalado
2. Ejecutar el contenedor PostgreSQL:
```bash
docker compose up -d
```

## Opción 2: PostgreSQL Local

Si prefieres instalar PostgreSQL localmente:

1. Instalar PostgreSQL 15
2. Crear la base de datos:
```sql
CREATE DATABASE cobranza_db;
CREATE USER cobranza WITH ENCRYPTED PASSWORD 'cobranza123';
GRANT ALL PRIVILEGES ON DATABASE cobranza_db TO cobranza;
```

3. Verificar que la variable `DATABASE_URL` en `.env` apunte correctamente

## Ejecutar Migraciones

```bash
# Generar el cliente Prisma
npx prisma generate

# Crear y ejecutar la primera migración
npx prisma migrate dev --name init

# Ejecutar el seed para datos de prueba
npm run db:seed
```

## Verificar la instalación

```bash
# Verificar que el servidor arranca sin errores
npm run dev

# En otra terminal, probar los endpoints
curl http://localhost:3000/api/health
curl http://localhost:3000/api/docs
```