import { Request, Response } from 'express'
import { HealthService } from './service'

export class HealthController {
  private healthService: HealthService

  constructor() {
    this.healthService = new HealthService()
  }

  getHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const healthStatus = await this.healthService.getHealthStatus()
      
      // Return appropriate status code based on health
      const statusCode = healthStatus.status === 'ok' ? 200 : 503
      res.status(statusCode).json(healthStatus)
    } catch (error) {
      console.error('Error en health check:', error)
      res.status(503).json({
        status: 'error',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        cron: 'inactive',
        whatsapp: 'disabled',
        dapta: 'disabled',
        uptime: 0,
        error: 'Health check failed'
      })
    }
  }
}