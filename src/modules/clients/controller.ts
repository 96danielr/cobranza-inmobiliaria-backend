import { Request, Response } from 'express'
import { ClientService } from './service'
import { AuthenticatedRequest } from '../../types/auth'

export class ClientController {
  private clientService: ClientService

  constructor() {
    this.clientService = new ClientService()
  }

  getClients = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        search: req.query.search as string
      }

      const result = await this.clientService.getClients(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getClients controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getClientById = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de cliente inválido'
        })
        return
      }

      const result = await this.clientService.getClientById(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 404
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getClientById controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  createClient = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const result = await this.clientService.createClient(authenticatedReq.tenantId, req.body)
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en createClient controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  updateClient = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de cliente inválido'
        })
        return
      }

      const result = await this.clientService.updateClient(authenticatedReq.tenantId, id, req.body)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en updateClient controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  deleteClient = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de cliente inválido'
        })
        return
      }

      const result = await this.clientService.deleteClient(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en deleteClient controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}