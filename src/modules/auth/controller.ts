import { Request, Response } from 'express'
import { AuthService } from './service'
import { AuthenticatedRequest } from '../../types/auth'
import {
  clientLoginSchema,
  clientChangePinSchema,
  adminLoginSchema,
  adminRegisterSchema
} from '../../utils/validations'

export class AuthController {
  private authService: AuthService

  constructor() {
    this.authService = new AuthService()
  }

  clientLogin = async (req: Request, res: Response): Promise<void> => {
    try {
      const validation = clientLoginSchema.safeParse(req.body)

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

      const result = await this.authService.clientLogin(validation.data)
      
      const statusCode = result.success ? 200 : 401
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en clientLogin controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  clientChangePin = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.clientId) {
        res.status(401).json({
          success: false,
          message: 'Token de cliente requerido'
        })
        return
      }

      const validation = clientChangePinSchema.safeParse(req.body)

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

      const result = await this.authService.clientChangePin(
        authenticatedReq.user.clientId,
        validation.data
      )
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en clientChangePin controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  adminLogin = async (req: Request, res: Response): Promise<void> => {
    try {
      const validation = adminLoginSchema.safeParse(req.body)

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

      const result = await this.authService.adminLogin(validation.data)
      
      const statusCode = result.success ? 200 : 401
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en adminLogin controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  adminRegister = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      if (!authenticatedReq.user?.adminId || !authenticatedReq.tenantId) {
        res.status(401).json({
          success: false,
          message: 'Token de admin requerido'
        })
        return
      }

      const validation = adminRegisterSchema.safeParse(req.body)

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

      const result = await this.authService.adminRegister(
        authenticatedReq.tenantId,
        validation.data
      )
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en adminRegister controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getProfile = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      res.json({
        success: true,
        user: {
          id: authenticatedReq.user.clientId || authenticatedReq.user.adminId,
          tenantId: authenticatedReq.user.tenantId,
          role: authenticatedReq.user.role
        }
      })
    } catch (error) {
      console.error('Error en getProfile controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}