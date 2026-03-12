import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { AuthenticatedRequest, JWTPayload } from '../types/auth'

export const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.header('Authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: 'Token de acceso requerido'
      })
      return
    }

    const token = authHeader.substring(7) // Remove 'Bearer ' prefix

    if (!process.env.JWT_SECRET) {
      res.status(500).json({
        success: false,
        message: 'Error de configuración del servidor'
      })
      return
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET) as JWTPayload

    ;(req as AuthenticatedRequest).user = decoded
    ;(req as AuthenticatedRequest).tenantId = decoded.tenantId

    next()
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        message: 'Token inválido'
      })
      return
    }

    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    })
  }
}

export const roleMiddleware = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      if (!authenticatedReq.user) {
        res.status(401).json({
          success: false,
          message: 'Usuario no autenticado'
        })
        return
      }

      if (!allowedRoles.includes(authenticatedReq.user.role)) {
        res.status(403).json({
          success: false,
          message: 'No tienes permisos para realizar esta acción'
        })
        return
      }

      next()
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}

export const tenantMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authenticatedReq = req as AuthenticatedRequest

    if (!authenticatedReq.user || !authenticatedReq.user.tenantId) {
      res.status(401).json({
        success: false,
        message: 'Información de tenant requerida'
      })
      return
    }

    authenticatedReq.tenantId = authenticatedReq.user.tenantId
    next()
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    })
  }
}