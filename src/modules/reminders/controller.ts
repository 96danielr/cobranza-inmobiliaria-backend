import { Request, Response } from 'express'
import { ReminderService } from './service'
import { AuthenticatedRequest } from '../../types/auth'
import { manualReminderSchema, daptaCallbackSchema } from '../../utils/validations'

export class ReminderController {
  private reminderService: ReminderService

  constructor() {
    this.reminderService = new ReminderService()
  }

  getReminderLogs = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        type: req.query.type as string,
        status: req.query.status as string,
        clientId: req.query.clientId as string,
        contractId: req.query.contractId as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      }

      const result = await this.reminderService.getReminderLogs(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getReminderLogs controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getEscalatedContracts = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.reminderService.getEscalatedContracts(authenticatedReq.tenantId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getEscalatedContracts controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  createManualReminder = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const validation = manualReminderSchema.safeParse(req.body)

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: 'Datos inválidos',
          errors: validation.error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message
          }))
        })
        return
      }

      const result = await this.reminderService.createManualReminder(
        authenticatedReq.tenantId,
        validation.data
      )
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en createManualReminder controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getMonthlyStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.reminderService.getMonthlyStats(authenticatedReq.tenantId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getMonthlyStats controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  triggerManualScan = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.adminId) {
        res.status(401).json({
          success: false,
          message: 'Token de admin requerido'
        })
        return
      }

      console.log(`🚀 Escaneo manual solicitado por admin: ${authenticatedReq.user.adminId}`)

      const result = await this.reminderService.triggerManualScan()
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en triggerManualScan controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  // PUBLIC WEBHOOK - No authentication required
  handleDaptaCallback = async (req: Request, res: Response): Promise<void> => {
    try {
      console.log('📞 Callback de Dapta recibido:', req.body)

      const validation = daptaCallbackSchema.safeParse(req.body)

      if (!validation.success) {
        console.error('❌ Callback inválido de Dapta:', validation.error.issues)
        res.status(400).json({
          success: false,
          message: 'Datos de callback inválidos',
          errors: validation.error.issues.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message
          }))
        })
        return
      }

      const result = await this.reminderService.handleDaptaCallback(validation.data)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)

      // Log resultado
      if (result.success) {
        console.log('✅ Callback de Dapta procesado exitosamente')
      } else {
        console.error('❌ Error procesando callback de Dapta:', result.message)
      }

    } catch (error) {
      console.error('Error en handleDaptaCallback controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}