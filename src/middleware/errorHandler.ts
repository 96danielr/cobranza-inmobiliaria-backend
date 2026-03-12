import { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'
import { Prisma } from '@prisma/client'
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken'

interface MulterError extends Error {
  code?: string
  field?: string
}

interface ErrorResponse {
  success: false
  error: string
  code?: string
}

export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error('🚨 Error capturado por el manejador global:', {
    message: error.message,
    stack: process.env.NODE_ENV !== 'production' ? error.stack : undefined,
    url: req.url,
    method: req.method,
    body: req.body,
    query: req.query,
    timestamp: new Date().toISOString()
  })

  let statusCode = 500
  let errorResponse: ErrorResponse = {
    success: false,
    error: 'Error interno del servidor'
  }

  // Zod validation errors
  if (error instanceof ZodError) {
    statusCode = 400
    const firstError = error.issues[0]
    errorResponse = {
      success: false,
      error: firstError.message,
      code: 'VALIDATION_ERROR'
    }
  }

  // Prisma errors
  else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    statusCode = 400
    
    switch (error.code) {
      case 'P2002':
        errorResponse = {
          success: false,
          error: 'Ya existe un registro con esos datos únicos',
          code: 'UNIQUE_CONSTRAINT'
        }
        break
      case 'P2025':
        statusCode = 404
        errorResponse = {
          success: false,
          error: 'Registro no encontrado',
          code: 'NOT_FOUND'
        }
        break
      case 'P2003':
        errorResponse = {
          success: false,
          error: 'Error de referencia: el registro está siendo usado por otros',
          code: 'FOREIGN_KEY_CONSTRAINT'
        }
        break
      case 'P2014':
        errorResponse = {
          success: false,
          error: 'Los datos proporcionados violan las restricciones de la base de datos',
          code: 'INVALID_RELATION'
        }
        break
      default:
        errorResponse = {
          success: false,
          error: 'Error en la base de datos',
          code: 'DATABASE_ERROR'
        }
    }
  }

  // Prisma Client Validation Error
  else if (error instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400
    errorResponse = {
      success: false,
      error: 'Datos inválidos proporcionados',
      code: 'PRISMA_VALIDATION_ERROR'
    }
  }

  // JWT errors
  else if (error instanceof TokenExpiredError) {
    statusCode = 401
    errorResponse = {
      success: false,
      error: 'Token expirado',
      code: 'TOKEN_EXPIRED'
    }
  }
  else if (error instanceof JsonWebTokenError) {
    statusCode = 401
    errorResponse = {
      success: false,
      error: 'Token inválido',
      code: 'INVALID_TOKEN'
    }
  }

  // Multer errors (file upload)
  else if ((error as MulterError).code) {
    const multerError = error as MulterError
    statusCode = 400
    
    switch (multerError.code) {
      case 'LIMIT_FILE_SIZE':
        errorResponse = {
          success: false,
          error: 'El archivo es demasiado grande. Máximo 5MB permitido',
          code: 'FILE_TOO_LARGE'
        }
        break
      case 'LIMIT_UNEXPECTED_FILE':
        errorResponse = {
          success: false,
          error: 'Campo de archivo inesperado',
          code: 'UNEXPECTED_FILE_FIELD'
        }
        break
      case 'INVALID_FILE_TYPE':
        errorResponse = {
          success: false,
          error: 'Tipo de archivo no permitido',
          code: 'INVALID_FILE_TYPE'
        }
        break
      default:
        errorResponse = {
          success: false,
          error: 'Error en la carga del archivo',
          code: 'FILE_UPLOAD_ERROR'
        }
    }
  }

  // Custom application errors
  else if (error.message.includes('No autorizado')) {
    statusCode = 401
    errorResponse = {
      success: false,
      error: error.message,
      code: 'UNAUTHORIZED'
    }
  }
  else if (error.message.includes('Acceso denegado')) {
    statusCode = 403
    errorResponse = {
      success: false,
      error: error.message,
      code: 'FORBIDDEN'
    }
  }
  else if (error.message.includes('No encontrado')) {
    statusCode = 404
    errorResponse = {
      success: false,
      error: error.message,
      code: 'NOT_FOUND'
    }
  }

  // Generic errors
  else if (error.message && process.env.NODE_ENV !== 'production') {
    errorResponse = {
      success: false,
      error: error.message,
      code: 'APPLICATION_ERROR'
    }
  }

  res.status(statusCode).json(errorResponse)
}