import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import path from 'path'
import prisma from './config/database'
import authRoutes from './modules/auth/routes'
import clientRoutes from './modules/clients/routes'
import lotRoutes from './modules/lots/routes'
import contractRoutes from './modules/contracts/routes'
import importRoutes from './modules/import/routes'
import paymentRoutes from './modules/payments/routes'
import reminderRoutes from './modules/reminders/routes'
import dashboardRoutes from './modules/dashboard/routes'
import portalRoutes from './modules/portal/routes'
import healthRoutes from './modules/health/routes'
import docsRoutes from './modules/docs/routes'
import { collectionScanner } from './cron/collectionScanner'
import { errorHandler } from './middleware/errorHandler'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

// CORS Configuration
const corsOptions = {
  origin: [
    process.env.ADMIN_URL || 'http://localhost:3001',
    process.env.PORTAL_URL || 'http://localhost:3002',
    'http://localhost:3003' // Puerto adicional para el frontend
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  credentials: true
}

app.use(cors(corsOptions))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Static files - serve uploads directory
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/clients', clientRoutes)
app.use('/api/lots', lotRoutes)
app.use('/api/projects', lotRoutes) // Project routes are in lot routes
app.use('/api/contracts', contractRoutes)
app.use('/api/import', importRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/reminders', reminderRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/portal', portalRoutes)
app.use('/api/health', healthRoutes)
app.use('/api/docs', docsRoutes)

app.get('/db-test', async (req, res) => {
  try {
    await prisma.$connect()
    res.json({ 
      status: 'OK', 
      message: 'Conexión a base de datos exitosa' 
    })
  } catch (error) {
    res.status(500).json({ 
      status: 'ERROR', 
      message: 'Error conectando a la base de datos',
      error: error instanceof Error ? error.message : 'Unknown error'
    })
  } finally {
    await prisma.$disconnect()
  }
})

// Global error handler - must be after all routes
app.use(errorHandler)

const server = app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en puerto ${PORT}`)
  console.log(`🏥 Health check: http://localhost:${PORT}/api/health`)
  console.log(`📚 API Docs: http://localhost:${PORT}/api/docs`)
  console.log(`🗄️ Database test: http://localhost:${PORT}/db-test`)
  console.log('\n🔗 API Endpoints disponibles:')
  console.log(`🔐 Auth: http://localhost:${PORT}/api/auth`)
  console.log(`👥 Clients: http://localhost:${PORT}/api/clients`)
  console.log(`🏘️  Lots: http://localhost:${PORT}/api/lots`)
  console.log(`🏢 Projects: http://localhost:${PORT}/api/projects`)
  console.log(`📋 Contracts: http://localhost:${PORT}/api/contracts`)
  console.log(`💰 Payments: http://localhost:${PORT}/api/payments`)
  console.log(`🔔 Reminders: http://localhost:${PORT}/api/reminders`)
  console.log(`📊 Dashboard: http://localhost:${PORT}/api/dashboard`)
  console.log(`🌐 Portal: http://localhost:${PORT}/api/portal`)
  console.log(`📊 Import Excel: http://localhost:${PORT}/api/import/excel`)
  console.log(`📁 Static files: http://localhost:${PORT}/uploads`)
  
  // Initialize collection scanner cron job
  console.log('\n🕐 Inicializando motor de cobranza automática...')
  collectionScanner.startCronJob()
})

process.on('SIGTERM', async () => {
  console.log('🛑 Cerrando servidor...')
  await prisma.$disconnect()
  server.close(() => {
    console.log('✅ Servidor cerrado correctamente')
    process.exit(0)
  })
})