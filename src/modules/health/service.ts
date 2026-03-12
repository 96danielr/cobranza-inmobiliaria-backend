import prisma from '../../config/database'
import { collectionScanner } from '../../cron/collectionScanner'

interface HealthStatus {
  status: 'ok' | 'error'
  version: string
  timestamp: string
  database: 'connected' | 'disconnected'
  cron: 'active' | 'inactive'
  whatsapp: 'enabled' | 'disabled'
  dapta: 'enabled' | 'disabled'
  uptime: number
}

export class HealthService {
  private startTime: number

  constructor() {
    this.startTime = Date.now()
  }

  async getHealthStatus(): Promise<HealthStatus> {
    // Test database connection
    let databaseStatus: 'connected' | 'disconnected' = 'disconnected'
    try {
      await prisma.$queryRaw`SELECT 1`
      databaseStatus = 'connected'
    } catch (error) {
      console.error('Database health check failed:', error)
      databaseStatus = 'disconnected'
    }

    // Check cron job status
    const cronStatus = collectionScanner.isRunning() ? 'active' : 'inactive'

    // Check service configurations
    const whatsappStatus = process.env.WHATSAPP_ENABLED === 'true' ? 'enabled' : 'disabled'
    const daptaStatus = process.env.DAPTA_ENABLED === 'true' ? 'enabled' : 'disabled'

    // Calculate uptime in seconds
    const uptime = Math.floor((Date.now() - this.startTime) / 1000)

    // Overall status
    const overallStatus = databaseStatus === 'connected' ? 'ok' : 'error'

    return {
      status: overallStatus,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      database: databaseStatus,
      cron: cronStatus,
      whatsapp: whatsappStatus,
      dapta: daptaStatus,
      uptime
    }
  }
}