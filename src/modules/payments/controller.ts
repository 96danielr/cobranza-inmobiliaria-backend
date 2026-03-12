import { Request, Response } from 'express'
import { PaymentService } from './service'
import { AuthenticatedRequest } from '../../types/auth'
import { reportPaymentSchema, approvePaymentSchema, rejectPaymentSchema } from '../../utils/validations'
import prisma from '../../config/database'

export class PaymentController {
  private paymentService: PaymentService

  constructor() {
    this.paymentService = new PaymentService()
  }

  // CLIENT ENDPOINTS
  reportPayment = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'Comprobante de pago requerido'
        })
        return
      }

      // Parse form data
      const formData = {
        contractId: req.body.contractId,
        cuotaNumber: parseInt(req.body.cuotaNumber),
        amount: parseFloat(req.body.amount),
        banco: req.body.banco,
        fechaPago: req.body.fechaPago
      }

      const validation = reportPaymentSchema.safeParse(formData)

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

      const result = await this.paymentService.reportPayment(
        authenticatedReq.user.clientId,
        {
          ...validation.data,
          comprobanteFile: req.file
        }
      )
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en reportPayment controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getMyPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const result = await this.paymentService.getClientPayments(authenticatedReq.user.clientId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getMyPayments controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getPaymentReceipt = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de pago inválido'
        })
        return
      }
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const result = await this.paymentService.getPaymentReceipt(
        authenticatedReq.user.clientId,
        id
      )
      
      if (result.success && result.data?.receiptUrl) {
        // Redirigir al archivo PDF
        res.redirect(result.data.receiptUrl)
      } else {
        const statusCode = result.success ? 200 : 404
        res.status(statusCode).json(result)
      }
    } catch (error) {
      console.error('Error en getPaymentReceipt controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  // ADMIN ENDPOINTS
  getPendingPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      }

      const result = await this.paymentService.getPendingPayments(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getPendingPayments controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getAllPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        status: req.query.status as any,
        clientId: req.query.clientId as string,
        contractId: req.query.contractId as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      }

      const result = await this.paymentService.getAllPayments(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getAllPayments controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  approvePayment = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de pago inválido'
        })
        return
      }
      
      if (!authenticatedReq.user?.adminId) {
        res.status(401).json({
          success: false,
          message: 'Token de admin requerido'
        })
        return
      }

      const validation = approvePaymentSchema.safeParse(req.body)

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

      // Obtener nombre del admin
      const admin = await prisma.adminUser.findUnique({
        where: { id: authenticatedReq.user.adminId }
      })

      const adminName = admin?.fullName || 'Administrador'

      const result = await this.paymentService.approvePayment(
        authenticatedReq.tenantId,
        id,
        adminName,
        validation.data.observacion
      )
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en approvePayment controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  rejectPayment = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de pago inválido'
        })
        return
      }
      
      if (!authenticatedReq.user?.adminId) {
        res.status(401).json({
          success: false,
          message: 'Token de admin requerido'
        })
        return
      }

      const validation = rejectPaymentSchema.safeParse(req.body)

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

      const result = await this.paymentService.rejectPayment(
        authenticatedReq.tenantId,
        id,
        validation.data.observacion
      )
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en rejectPayment controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}