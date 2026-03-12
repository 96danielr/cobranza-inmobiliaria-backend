import { Request, Response } from 'express'
import { ImportService } from './service'
import { AuthenticatedRequest } from '../../types/auth'

export class ImportController {
  private importService: ImportService

  constructor() {
    this.importService = new ImportService()
  }

  importExcel = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No se ha enviado ningún archivo'
        })
        return
      }

      // Validar que sea un archivo Excel
      const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'application/octet-stream'
      ]

      if (!allowedTypes.includes(req.file.mimetype)) {
        res.status(400).json({
          success: false,
          message: 'El archivo debe ser un Excel (.xlsx o .xls)'
        })
        return
      }

      console.log(`📊 Iniciando importación de Excel para tenant: ${authenticatedReq.tenantId}`)
      console.log(`📄 Archivo: ${req.file.originalname} (${req.file.size} bytes)`)

      const result = await this.importService.importExcel(authenticatedReq.tenantId, req.file.buffer)

      if (result.success) {
        console.log(`✅ Importación exitosa:`, result.summary)
      } else {
        console.log(`❌ Error en importación:`, result.message)
      }

      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)

    } catch (error) {
      console.error('Error en importExcel controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor durante la importación'
      })
    }
  }
}