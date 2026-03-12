import { Request, Response } from 'express'
import { PortalService } from './service'
import { PaymentService } from '../payments/service'
import { AuthenticatedRequest } from '../../types/auth'
import fs from 'fs'
import path from 'path'

export class PortalController {
  private portalService: PortalService
  private paymentService: PaymentService

  constructor() {
    this.portalService = new PortalService()
    this.paymentService = new PaymentService()
  }

  getHome = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const result = await this.portalService.getPortalHome(authenticatedReq.user.clientId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getHome controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getContract = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID inválido'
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

      if (!id) {
        res.status(400).json({
          success: false,
          message: 'ID de contrato requerido'
        })
        return
      }

      const result = await this.portalService.getContractDetail(id, authenticatedReq.user.clientId)
      
      const statusCode = result.success ? 200 : 404
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getContract controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const page = parseInt(req.query.page as string) || 1
      const limit = Math.min(50, parseInt(req.query.limit as string) || 10)

      const result = await this.paymentService.getClientPaymentHistory(
        authenticatedReq.user.clientId, 
        page, 
        limit
      )
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getPayments controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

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

      const result = await this.paymentService.reportPayment(
        authenticatedReq.user.clientId,
        {
          ...formData,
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

  getReceipt = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { paymentId } = req.params
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      if (!paymentId) {
        res.status(400).json({
          success: false,
          message: 'ID de pago requerido'
        })
        return
      }

      // Verificar que el pago pertenece al cliente y está aprobado
      const paymentResult = await this.paymentService.getPaymentForClient(
        Array.isArray(paymentId) ? paymentId[0] : paymentId, 
        authenticatedReq.user.clientId
      )
      
      if (!paymentResult.success || !paymentResult.data) {
        res.status(404).json({
          success: false,
          message: 'Pago no encontrado'
        })
        return
      }

      if (paymentResult.data.status !== 'APROBADO') {
        res.status(400).json({
          success: false,
          message: 'El recibo solo está disponible para pagos aprobados'
        })
        return
      }

      // Generar recibo PDF
      const receiptResult = await this.paymentService.generateReceipt(
        Array.isArray(paymentId) ? paymentId[0] : paymentId
      ) as { success: boolean; filePath?: string; message?: string }
      
      if (!receiptResult.success || !receiptResult.filePath) {
        res.status(500).json({
          success: false,
          message: 'Error generando recibo'
        })
        return
      }

      // Verificar que el archivo existe
      if (!fs.existsSync(receiptResult.filePath)) {
        res.status(404).json({
          success: false,
          message: 'Archivo de recibo no encontrado'
        })
        return
      }

      // Enviar archivo PDF
      const fileName = `recibo-${paymentId}.pdf`
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
      
      const fileStream = fs.createReadStream(receiptResult.filePath)
      fileStream.pipe(res)

    } catch (error) {
      console.error('Error en getReceipt controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}