import { Request, Response } from 'express'
import { DashboardService } from './service'
import { ExcelService } from './excelService'
import { AuthenticatedRequest } from '../../types/auth'
import dayjs from 'dayjs'

export class DashboardController {
  private dashboardService: DashboardService
  private excelService: ExcelService

  constructor() {
    this.dashboardService = new DashboardService()
    this.excelService = new ExcelService()
  }

  getSummary = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.dashboardService.getDashboardSummary(authenticatedReq.tenantId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getSummary controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getRankingMorosos = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const page = parseInt(req.query.page as string) || 1
      const limit = Math.min(100, parseInt(req.query.limit as string) || 10)
      const sortBy = (req.query.sortBy as 'diasMora' | 'monto') || 'diasMora'
      const order = (req.query.order as 'asc' | 'desc') || 'desc'

      const result = await this.dashboardService.getRankingMorosos(
        authenticatedReq.tenantId,
        page,
        limit,
        sortBy,
        order
      )
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getRankingMorosos controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getRecaudoMensual = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const year = parseInt(req.query.year as string) || dayjs().year()

      // Validate year range
      const currentYear = dayjs().year()
      if (year < currentYear - 10 || year > currentYear + 1) {
        res.status(400).json({
          success: false,
          message: 'Año inválido. Debe estar entre ' + (currentYear - 10) + ' y ' + (currentYear + 1)
        })
        return
      }

      const result = await this.dashboardService.getRecaudoMensual(authenticatedReq.tenantId, year)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getRecaudoMensual controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getComportamiento = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.dashboardService.getComportamientoClientes(authenticatedReq.tenantId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getComportamiento controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  exportCartera = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      console.log(`📊 Generando Excel de cartera para tenant: ${authenticatedReq.tenantId}`)

      const buffer = await this.excelService.generateCarteraExcel(authenticatedReq.tenantId)
      const fileName = this.excelService.getFileName()

      // Set response headers for file download
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`)
      res.setHeader('Content-Length', buffer.length)

      console.log(`✅ Excel generado: ${fileName} (${buffer.length} bytes)`)

      // Send the buffer
      res.send(buffer)
    } catch (error) {
      console.error('Error en exportCartera controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error generando archivo Excel'
      })
    }
  }

  // CLIENT ENDPOINT
  getClientSummary = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const result = await this.dashboardService.getClientSummary(authenticatedReq.user.clientId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getClientSummary controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}