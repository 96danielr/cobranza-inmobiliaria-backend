import { Request, Response } from 'express'
import { ContractService } from './service'
import { AuthenticatedRequest } from '../../types/auth'

export class ContractController {
  private contractService: ContractService

  constructor() {
    this.contractService = new ContractService()
  }

  getContracts = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      
      const query = {
        status: req.query.status as any,
        clientId: req.query.clientId as string,
        diasMoraMin: req.query.diasMoraMin ? parseInt(req.query.diasMoraMin as string) : undefined,
        diasMoraMax: req.query.diasMoraMax ? parseInt(req.query.diasMoraMax as string) : undefined,
        page: req.query.page ? parseInt(req.query.page as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      }

      const result = await this.contractService.getContracts(authenticatedReq.tenantId, query)
      
      const statusCode = result.success ? 200 : 500
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getContracts controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getContractById = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de contrato inválido'
        })
        return
      }

      const result = await this.contractService.getContractById(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 404
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getContractById controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  createContract = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest

      const result = await this.contractService.createContract(authenticatedReq.tenantId, req.body)
      
      const statusCode = result.success ? 201 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en createContract controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  updateContract = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de contrato inválido'
        })
        return
      }

      const result = await this.contractService.updateContract(authenticatedReq.tenantId, id, req.body)
      
      const statusCode = result.success ? 200 : 400
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en updateContract controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }

  getEstadoCuenta = async (req: Request, res: Response): Promise<void> => {
    try {
      const authenticatedReq = req as AuthenticatedRequest
      const { id } = req.params
      if (!id || Array.isArray(id)) {
        res.status(400).json({
          success: false,
          message: 'ID de contrato inválido'
        })
        return
      }

      const result = await this.contractService.getEstadoCuenta(authenticatedReq.tenantId, id)
      
      const statusCode = result.success ? 200 : 404
      res.status(statusCode).json(result)
    } catch (error) {
      console.error('Error en getEstadoCuenta controller:', error)
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      })
    }
  }
}