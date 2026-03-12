# Sistema de Cobranza Inmobiliaria

Sistema completo de gestión de cobranza para empresas inmobiliarias desarrollado con Express.js, PostgreSQL, Prisma ORM y Next.js.

## 🏗️ Arquitectura

- **Backend**: Express.js + TypeScript + PostgreSQL + Prisma ORM
- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS + Zustand
- **Base de Datos**: PostgreSQL con Docker
- **Autenticación**: JWT con roles diferenciados
- **Notificaciones**: WhatsApp Business API + AI Calls (Dapta)
- **Archivos**: Sistema de upload con multer + PDFs con PDFKit

## 📋 Características

### 🔐 Sistema de Autenticación
- **Administradores**: Login con email/password + roles (ADMIN, COBROS)
- **Clientes**: Login con cédula/PIN (4 dígitos)
- **Tokens JWT** con expiración configurable
- **Middleware de autorización** por roles

### 👥 Gestión de Clientes
- CRUD completo de clientes
- Búsqueda y filtrado avanzado
- Gestión de PINs para acceso al portal
- Historial de pagos y mora

### 🏘️ Gestión Inmobiliaria
- **Proyectos**: Diferentes urbanizaciones/conjuntos
- **Lotes**: Inventario con manzana, nomenclatura, área
- **Contratos**: Vinculación cliente-lote con términos de pago
- **Estados de cuenta** automatizados

### 💰 Sistema de Pagos
- **Reporte de pagos** por clientes con comprobantes
- **Flujo de aprobación** por administradores
- **Generación automática de recibos PDF**
- **Estados**: PENDIENTE → APROBADO/RECHAZADO
- **Cálculo automático** de saldos y cuotas

### 🤖 Motor de Cobranza Automática
- **Escaneo diario** programado (7:00 AM COT)
- **WhatsApp automático** en fechas clave:
  - 5 días antes del vencimiento (recordatorio)
  - Día de vencimiento 
  - 3, 10, 14 días de mora (escalamiento)
- **Llamadas con IA** (Dapta) a los 15 días de mora
- **Prevención de duplicados** (cooldown de 25 días)

### 📊 Dashboard y Reportes
- **Resumen ejecutivo**: cartera, mora, recaudo
- **Ranking de morosos** con paginación
- **Análisis mensual** y tendencias
- **Comportamiento de clientes** por tags
- **Exportación a Excel** de cartera completa
- **Estadísticas de gestión** (WhatsApp, llamadas)

### 🌐 Portal del Cliente
- **Vista personal** de contratos y pagos
- **Reporte de pagos** con upload de comprobantes
- **Descarga de recibos** oficiales
- **Estado de cuenta** en tiempo real

### 📤 Importación Masiva
- **Carga Excel** para clientes, lotes, contratos
- **Validación automática** de datos
- **Creación en lote** con rollback en errores

## 🚀 Instalación y Configuración

### Prerrequisitos
- Node.js 18+ 
- Docker y Docker Compose
- PostgreSQL (vía Docker)

### 1. Clonar y preparar Backend

```bash
cd cobranza-inmobiliaria
npm install
```

### 2. Configurar Base de Datos

```bash
# Levantar PostgreSQL con Docker
docker compose up -d

# Ejecutar migraciones
npx prisma migrate dev

# Poblar datos iniciales
npm run db:seed
```

### 3. Configurar Variables de Entorno

Crear `.env` en la raíz del proyecto backend:

```bash
# Database
DATABASE_URL="postgresql://cobranza:cobranza123@localhost:5432/cobranza_db"

# Security
JWT_SECRET="super-secret-jwt-key-for-cobranza-system-2024"
JWT_EXPIRES_IN="7d"
JWT_ADMIN_EXPIRES_IN="12h"

# App
PORT=3000
NODE_ENV=development
CRON_TIMEZONE="America/Bogota"
APP_URL="http://localhost:3000"

# WhatsApp (opcional)
WHATSAPP_ENABLED=false
WHATSAPP_WEBHOOK_URL=""
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_PHONE_ID=""
WHATSAPP_VERIFY_TOKEN=""

# Dapta AI (opcional)
DAPTA_ENABLED=false  
DAPTA_API_KEY=""
DAPTA_WEBHOOK_URL=""
```

### 4. Iniciar Backend

```bash
# Desarrollo
npm run dev

# Producción
npm run build
npm start
```

El backend estará disponible en `http://localhost:3000`

### 5. Configurar Frontend

```bash
cd cobranza-portal
npm install
```

Crear `.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3000/api
```

### 6. Iniciar Frontend

```bash
npm run dev
```

El frontend estará disponible en `http://localhost:3002`

## 🧪 Testing

### Probar API
```bash
# Backend debe estar corriendo
./test-api.sh
```

### Datos de Prueba (seed)

**Administrador:**
- Email: `admin@alicante.com`
- Password: `admin123`

**Cliente de Prueba:**
- Cédula: `12345678`
- PIN: `1234`

## 📁 Estructura del Proyecto

```
cobranza-inmobiliaria/          # Backend
├── src/
│   ├── config/                 # Configuración DB, CORS
│   ├── middleware/             # Auth, upload, errors
│   ├── modules/               # Módulos de negocio
│   │   ├── auth/              # Autenticación
│   │   ├── clients/           # Gestión clientes
│   │   ├── contracts/         # Contratos
│   │   ├── dashboard/         # Reportes y analytics
│   │   ├── lots/              # Inventario lotes
│   │   ├── payments/          # Sistema de pagos
│   │   ├── portal/            # Portal cliente
│   │   ├── projects/          # Proyectos inmobiliarios
│   │   ├── receipts/          # Generación PDFs
│   │   └── reminders/         # Motor cobranza
│   ├── cron/                  # Tareas programadas
│   ├── types/                 # Tipos TypeScript
│   └── utils/                 # Validaciones Zod
├── prisma/
│   ├── schema.prisma          # Esquema base de datos
│   └── seed.ts                # Datos iniciales
└── uploads/                   # Archivos subidos

cobranza-portal/               # Frontend
├── src/
│   ├── app/                   # App Router Next.js 14
│   │   ├── admin/            # Panel administrador
│   │   ├── client/           # Portal cliente
│   │   └── layout.tsx
│   ├── components/            # Componentes reutilizables
│   ├── lib/                   # API client, utils
│   ├── stores/                # Zustand stores
│   └── types/                 # Tipos TypeScript
```

## 🔄 API Endpoints

### Autenticación
- `POST /api/auth/admin/login` - Login administrador
- `POST /api/auth/client/login` - Login cliente
- `GET /api/auth/verify` - Verificar token

### Administración
- `GET /api/clients` - Listar clientes
- `GET /api/contracts` - Listar contratos  
- `GET /api/payments` - Listar pagos
- `POST /api/payments/:id/approve` - Aprobar pago
- `GET /api/dashboard/summary` - Dashboard resumen

### Portal Cliente
- `GET /api/portal/home` - Página inicio cliente
- `GET /api/portal/contracts` - Contratos del cliente
- `POST /api/portal/report-payment` - Reportar pago
- `GET /api/portal/receipt/:id` - Descargar recibo

### Motor de Cobranza
- `GET /api/reminders/logs` - Historial gestiones
- `POST /api/reminders/manual-scan` - Escaneo manual
- `POST /api/reminders/dapta-callback` - Webhook Dapta

### Sistema
- `GET /api/health` - Estado del sistema
- `GET /api/docs` - Documentación API

Ver documentación completa en: `http://localhost:3000/api/docs`

## 🔧 Configuración de Producción

### Base de Datos
```bash
# Migrar en producción
npx prisma migrate deploy
npx prisma generate
```

### Variables de Entorno Producción
```bash
NODE_ENV=production
DATABASE_URL="postgresql://user:pass@host:5432/db"
JWT_SECRET="secure-random-secret-key"
APP_URL="https://tu-dominio.com"
PORT=3000

# Habilitar servicios externos
WHATSAPP_ENABLED=true
DAPTA_ENABLED=true
```

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 🤖 Motor de Cobranza

El sistema incluye un motor automatizado que:

1. **Escanea contratos diariamente** a las 7:00 AM
2. **Calcula días de mora** basado en fechas de vencimiento
3. **Ejecuta acciones automáticas**:
   - WhatsApp a los -5, 0, +3, +10, +14 días
   - Llamada IA a los +15 días
4. **Previene spam** con cooldown de 25 días
5. **Registra todas las gestiones** para seguimiento
6. **Escala casos complejos** para gestión humana

### Configuración Cron
```typescript
// Ejecuta todos los días a las 7:00 AM COT
cron.schedule('0 7 * * *', async () => {
  await collectionScanner.scanAllContracts()
}, {
  timezone: 'America/Bogota'
})
```

### Plantillas WhatsApp
- `WHATSAPP_REMINDER` - Recordatorio amigable
- `WHATSAPP_DUE` - Vencimiento hoy
- `WHATSAPP_COBRO1` - Primera gestión de mora
- `WHATSAPP_COBRO2` - Segunda gestión
- `WHATSAPP_PRE_CALL` - Previo a llamada IA

## 📊 Modelo de Datos

### Entidades Principales
- **Tenant**: Multi-tenancy para diferentes inmobiliarias
- **User**: Administradores del sistema
- **Client**: Clientes compradores
- **Project**: Proyectos inmobiliarios
- **Lot**: Lotes disponibles
- **Contract**: Contratos de venta
- **Payment**: Pagos realizados
- **ReminderLog**: Historial de gestiones

### Relaciones Clave
- Cliente → Múltiples Contratos
- Contrato → Un Lote, Un Cliente
- Contrato → Múltiples Pagos
- Cliente → Múltiples ReminderLogs

## 🐛 Solución de Problemas

### Backend no inicia
```bash
# Verificar base de datos
docker compose ps
npm run db:migrate
```

### Error de autenticación
```bash
# Verificar JWT_SECRET en .env
# Recrear usuario admin
npm run db:seed
```

### Frontend no conecta con API
```bash
# Verificar NEXT_PUBLIC_API_URL en .env.local
# Verificar CORS en backend
```

### Cron no ejecuta
```bash
# Verificar timezone en .env
# Verificar logs del sistema
# Ejecutar manualmente: POST /api/reminders/manual-scan
```

## 📈 Métricas y Monitoreo

El sistema incluye endpoints para monitoreo:
- `GET /api/health` - Estado general
- `GET /db-test` - Conexión base de datos
- `GET /api/reminders/stats` - Estadísticas gestión

## 🔒 Seguridad

- **Autenticación JWT** con expiración
- **Autorización basada en roles**
- **Validación de entrada** con Zod
- **Sanitización de archivos** subidos
- **Logs de auditoría** en gestiones
- **Conexión segura** a base de datos

## 🤝 Contribución

1. Fork del proyecto
2. Crear rama para feature (`git checkout -b feature/nueva-funcionalidad`)
3. Commit cambios (`git commit -am 'Agregar nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Crear Pull Request

## 📄 Licencia

Este proyecto está licenciado bajo ISC License.

## 📞 Soporte

Para soporte técnico:
- **Sistema**: Revisar logs en `docker compose logs`
- **API**: Usar `/api/docs` para documentación
- **Errores**: Verificar `/api/health` para diagnósticos

---

**Desarrollado con ❤️ para optimizar la gestión de cobranza inmobiliaria**