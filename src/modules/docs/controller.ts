import { Request, Response } from 'express'
import { DocsService } from './service'

export class DocsController {
  private docsService: DocsService

  constructor() {
    this.docsService = new DocsService()
  }

  getDocs = (req: Request, res: Response): void => {
    try {
      const documentation = this.docsService.getApiDocumentation()
      
      res.json({
        success: true,
        data: {
          title: 'API Sistema de Cobranza Inmobiliaria',
          version: '1.0.0',
          description: 'Documentación completa de endpoints disponibles',
          baseUrl: process.env.APP_URL || 'http://localhost:3000',
          routes: documentation,
          totalRoutes: Object.values(documentation).reduce((sum, routes) => sum + routes.length, 0),
          modules: Object.keys(documentation),
          generatedAt: new Date().toISOString()
        }
      })
    } catch (error) {
      console.error('Error generando documentación:', error)
      res.status(500).json({
        success: false,
        error: 'Error generando documentación de la API'
      })
    }
  }
}