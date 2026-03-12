import { Request, Response } from 'express'
import { LotService } from './service'
import { AuthenticatedRequest } from '../../types/auth'

export class LotController {
  private lotService: LotService

  constructor() {
    this.lotService = new LotService()
  }

  getProjects = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.lotService.getProjects(authenticatedReq.tenantId)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getProjects controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  createProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.lotService.createProject(authenticatedReq.tenantId, req.body)
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en createProject controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getLots = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        projectId: req.query.projectId as string,
        status: req.query.status as any,
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      }

      const result = await this.lotService.getLots(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getLots controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getLotById = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de lote inválido'
        })
        return
      }

      const result = await this.lotService.getLotById(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 404
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getLotById controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  createLot = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.lotService.createLot(authenticatedReq.tenantId, req.body)
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en createLot controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  updateLot = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de lote inválido'
        })
        return
      }

      const result = await this.lotService.updateLot(authenticatedReq.tenantId, id, req.body)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en updateLot controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  deleteLot = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de lote inválido'
        })
        return
      }

      const result = await this.lotService.deleteLot(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en deleteLot controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}