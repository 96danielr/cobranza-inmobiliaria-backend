import dayjs from 'dayjs'
import prisma from '../../config/database'
import { ContractStatus } from '@prisma/client'

export interface CreateContractRequest {
  clientId: string
  lotId: string
  fechaContrato: string
  valorTotal: number
  valorCuota: number
  diaPago: number
  totalCuotas: number
  fechaInicioCuotas: string
}

export interface UpdateContractRequest {
  valorCuota?: number
  diaPago?: number
  status?: ContractStatus
}

export interface ContractListQuery {
  status?: ContractStatus
  clientId?: string
  diasMoraMin?: number
  diasMoraMax?: number
  page?: number
  limit?: number
}

export interface EstadoCuenta {
  contract: any
  totalPagado: number
  totalPendiente: number
  cuotasPagadas: number
  cuotasPendientes: number
  diasMora: number
  proximoVencimiento: string | null
  estadoPagos: any[]
}

export class ContractService {
  async getContracts(tenantId: string, query: ContractListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        client: {
          tenantId
        }
      }

      if (query.status) {
        where.status = query.status
      }

      if (query.clientId) {
        where.clientId = query.clientId
      }

      const [contracts, total] = await Promise.all([
        prisma.contract.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            client: {
              select: {
                id: true,
                cedula: true,
                fullName: true,
                phone: true,
                behaviorTag: true
              }
            },
            lot: {
              include: {
                project: {
                  select: {
                    name: true,
                    location: true
                  }
                }
              }
            },
            payments: {
              where: { status: 'APROBADO' },
              select: {
                amount: true
              }
            },
            _count: {
              select: {
                payments: true
              }
            }
          }
        }),
        prisma.contract.count({ where })
      ])

      // Calcular días de mora para cada contrato
      const contractsWithMora = contracts.map(contract => {
        const totalPagado = contract.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
        const cuotasPagadas = contract.payments.length
        
        // Calcular fecha esperada basada en cuotas pagadas
        const fechaEsperada = dayjs(contract.fechaInicioCuotas).add(cuotasPagadas * 30, 'days')
        const diasMora = dayjs().diff(fechaEsperada, 'days')

        return {
          ...contract,
          totalPagado,
          diasMora: Math.max(0, diasMora)
        }
      })

      // Filtrar por días de mora si se especifica
      let filteredContracts = contractsWithMora
      if (query.diasMoraMin !== undefined || query.diasMoraMax !== undefined) {
        filteredContracts = contractsWithMora.filter(contract => {
          if (query.diasMoraMin !== undefined && contract.diasMora < query.diasMoraMin) return false
          if (query.diasMoraMax !== undefined && contract.diasMora > query.diasMoraMax) return false
          return true
        })
      }

      return {
        success: true,
        data: {
          contracts: filteredContracts,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getContracts:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getContractById(tenantId: string, contractId: string) {
    try {
      const contract = await prisma.contract.findFirst({
        where: {
          id: contractId,
          client: {
            tenantId
          }
        },
        include: {
          client: true,
          lot: {
            include: {
              project: true
            }
          },
          payments: {
            orderBy: { cuotaNumber: 'asc' }
          },
          reminderLogs: {
            orderBy: { createdAt: 'desc' },
            take: 10
          }
        }
      })

      if (!contract) {
        return {
          success: false,
          message: 'Contrato no encontrado'
        }
      }

      return {
        success: true,
        data: contract
      }
    } catch (error) {
      console.error('Error en getContractById:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async createContract(tenantId: string, data: CreateContractRequest) {
    try {
      // Verificar que el cliente pertenece al tenant
      const client = await prisma.client.findFirst({
        where: {
          id: data.clientId,
          tenantId
        }
      })

      if (!client) {
        return {
          success: false,
          message: 'Cliente no encontrado'
        }
      }

      // Verificar que el lote existe y está disponible
      const lot = await prisma.lot.findFirst({
        where: {
          id: data.lotId,
          project: {
            tenantId
          }
        },
        include: {
          contracts: true
        }
      })

      if (!lot) {
        return {
          success: false,
          message: 'Lote no encontrado'
        }
      }

      if (lot.contracts.length > 0) {
        return {
          success: false,
          message: 'El lote ya tiene un contrato asociado'
        }
      }

      if (lot.status !== 'DISPONIBLE') {
        return {
          success: false,
          message: 'El lote no está disponible'
        }
      }

      // Crear el contrato en una transacción
      const contract = await prisma.$transaction(async (tx) => {
        // Crear contrato
        const newContract = await tx.contract.create({
          data: {
            clientId: data.clientId,
            lotId: data.lotId,
            fechaContrato: new Date(data.fechaContrato),
            valorTotal: data.valorTotal,
            valorCuota: data.valorCuota,
            diaPago: data.diaPago,
            totalCuotas: data.totalCuotas,
            fechaInicioCuotas: new Date(data.fechaInicioCuotas),
            status: 'ACTIVO'
          }
        })

        // Actualizar estado del lote a VENDIDO
        await tx.lot.update({
          where: { id: data.lotId },
          data: { status: 'VENDIDO' }
        })

        // Crear pagos pendientes para todas las cuotas
        const payments = []
        for (let i = 1; i <= data.totalCuotas; i++) {
          payments.push({
            contractId: newContract.id,
            cuotaNumber: i,
            amount: data.valorCuota,
            status: 'PENDIENTE' as any
          })
        }

        await tx.payment.createMany({
          data: payments
        })

        return newContract
      })

      return {
        success: true,
        message: 'Contrato creado exitosamente',
        data: contract
      }
    } catch (error) {
      console.error('Error en createContract:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async updateContract(tenantId: string, contractId: string, data: UpdateContractRequest) {
    try {
      const existingContract = await prisma.contract.findFirst({
        where: {
          id: contractId,
          client: {
            tenantId
          }
        }
      })

      if (!existingContract) {
        return {
          success: false,
          message: 'Contrato no encontrado'
        }
      }

      const contract = await prisma.contract.update({
        where: { id: contractId },
        data: {
          ...(data.valorCuota !== undefined && { valorCuota: data.valorCuota }),
          ...(data.diaPago !== undefined && { diaPago: data.diaPago }),
          ...(data.status && { status: data.status })
        }
      })

      return {
        success: true,
        message: 'Contrato actualizado exitosamente',
        data: contract
      }
    } catch (error) {
      console.error('Error en updateContract:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getEstadoCuenta(tenantId: string, contractId: string): Promise<{ success: boolean; data?: EstadoCuenta; message?: string }> {
    try {
      const contract = await prisma.contract.findFirst({
        where: {
          id: contractId,
          client: {
            tenantId
          }
        },
        include: {
          client: true,
          lot: {
            include: {
              project: true
            }
          },
          payments: {
            orderBy: { cuotaNumber: 'asc' }
          }
        }
      })

      if (!contract) {
        return {
          success: false,
          message: 'Contrato no encontrado'
        }
      }

      // Calcular totales
      const paymentsAprobados = contract.payments.filter(p => p.status === 'APROBADO')
      const totalPagado = paymentsAprobados.reduce((sum, payment) => sum + Number(payment.amount), 0)
      const totalPendiente = Number(contract.valorTotal) - totalPagado
      const cuotasPagadas = paymentsAprobados.length
      const cuotasPendientes = contract.totalCuotas - cuotasPagadas

      // Calcular días de mora
      const fechaEsperada = dayjs(contract.fechaInicioCuotas).add(cuotasPagadas * 30, 'days')
      const diasMora = Math.max(0, dayjs().diff(fechaEsperada, 'days'))

      // Calcular próximo vencimiento
      let proximoVencimiento = null
      if (cuotasPendientes > 0) {
        proximoVencimiento = dayjs(contract.fechaInicioCuotas)
          .add((cuotasPagadas + 1) * 30, 'days')
          .format('YYYY-MM-DD')
      }

      // Estado detallado de pagos
      const estadoPagos = contract.payments.map((payment, index) => ({
        cuotaNumber: payment.cuotaNumber,
        amount: payment.amount,
        fechaPago: payment.fechaPago,
        status: payment.status,
        comprobante: payment.comprobante,
        banco: payment.banco,
        observacion: payment.observacion,
        fechaVencimiento: dayjs(contract.fechaInicioCuotas).add(payment.cuotaNumber * 30, 'days').format('YYYY-MM-DD'),
        diasAtraso: payment.status === 'PENDIENTE' 
          ? Math.max(0, dayjs().diff(dayjs(contract.fechaInicioCuotas).add(payment.cuotaNumber * 30, 'days'), 'days'))
          : 0
      }))

      const estadoCuenta: EstadoCuenta = {
        contract,
        totalPagado,
        totalPendiente,
        cuotasPagadas,
        cuotasPendientes,
        diasMora,
        proximoVencimiento,
        estadoPagos
      }

      return {
        success: true,
        data: estadoCuenta
      }
    } catch (error) {
      console.error('Error en getEstadoCuenta:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }
}