import prisma from '../../config/database'
import path from 'path'
import { ReceiptService } from '../receipts/service'

export interface ReportPaymentRequest {
  contractId: string
  cuotaNumber: number
  amount: number
  banco: string
  fechaPago: string
  comprobanteFile?: Express.Multer.File
}

export interface PaymentListQuery {
  status?: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'
  clientId?: string
  contractId?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  limit?: number
}

export class PaymentService {
  private receiptService: ReceiptService

  constructor() {
    this.receiptService = new ReceiptService()
  }

  // CLIENT OPERATIONS
  async getClientPaymentHistory(clientId: string, page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit

      const [payments, total] = await Promise.all([
        prisma.payment.findMany({
          where: {
            contract: { clientId }
          },
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            contract: {
              include: {
                lot: {
                  include: {
                    project: {
                      select: { name: true }
                    }
                  }
                }
              }
            }
          }
        }),
        prisma.payment.count({
          where: {
            contract: { clientId }
          }
        })
      ])

      return {
        success: true,
        data: {
          payments,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getClientPaymentHistory:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getPaymentForClient(paymentId: string, clientId: string) {
    try {
      const payment = await prisma.payment.findFirst({
        where: {
          id: paymentId,
          contract: { clientId }
        },
        include: {
          contract: {
            include: {
              client: {
                select: {
                  fullName: true,
                  cedula: true
                }
              },
              lot: {
                include: {
                  project: {
                    select: { name: true }
                  }
                }
              }
            }
          }
        }
      })

      if (!payment) {
        return {
          success: false,
          message: 'Pago no encontrado'
        }
      }

      return {
        success: true,
        data: payment
      }
    } catch (error) {
      console.error('Error en getPaymentForClient:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async generateReceipt(paymentId: string) {
    try {
      const filePath = await this.receiptService.generateReceipt(paymentId, 'SYSTEM')
      return {
        success: true,
        filePath
      }
    } catch (error) {
      console.error('Error en generateReceipt:', error)
      return {
        success: false,
        message: 'Error generando recibo'
      }
    }
  }

  async reportPayment(clientId: string, data: ReportPaymentRequest) {
    try {
      // Verificar que el contrato pertenece al cliente
      const contract = await prisma.contract.findFirst({
        where: {
          id: data.contractId,
          clientId
        }
      })

      if (!contract) {
        return {
          success: false,
          message: 'Contrato no encontrado o no pertenece al cliente'
        }
      }

      // Verificar que la cuota no esté ya aprobada
      const existingPayment = await prisma.payment.findFirst({
        where: {
          contractId: data.contractId,
          cuotaNumber: data.cuotaNumber,
          status: 'APROBADO'
        }
      })

      if (existingPayment) {
        return {
          success: false,
          message: 'Esta cuota ya está aprobada'
        }
      }

      // Buscar si ya existe un pago pendiente para esta cuota
      const pendingPayment = await prisma.payment.findFirst({
        where: {
          contractId: data.contractId,
          cuotaNumber: data.cuotaNumber,
          status: 'PENDIENTE'
        }
      })

      let payment
      const paymentData = {
        amount: data.amount,
        fechaPago: new Date(data.fechaPago),
        banco: data.banco,
        comprobante: data.comprobanteFile 
          ? `/uploads/comprobantes/${data.comprobanteFile.filename}` 
          : null,
        status: 'PENDIENTE' as any
      }

      if (pendingPayment) {
        // Actualizar pago pendiente existente
        payment = await prisma.payment.update({
          where: { id: pendingPayment.id },
          data: paymentData
        })
      } else {
        // Crear nuevo pago
        payment = await prisma.payment.create({
          data: {
            contractId: data.contractId,
            cuotaNumber: data.cuotaNumber,
            ...paymentData
          }
        })
      }

      return {
        success: true,
        message: 'Pago reportado exitosamente. Está pendiente de aprobación',
        data: payment
      }
    } catch (error) {
      console.error('Error en reportPayment:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getClientPayments(clientId: string) {
    try {
      const contracts = await prisma.contract.findMany({
        where: { clientId },
        include: {
          payments: {
            orderBy: { cuotaNumber: 'asc' }
          },
          lot: {
            include: {
              project: {
                select: {
                  name: true
                }
              }
            }
          }
        }
      })

      const paymentsGrouped = contracts.map(contract => ({
        contractId: contract.id,
        lote: `${contract.lot.manzana}-${contract.lot.nomenclatura}`,
        proyecto: contract.lot.project.name,
        valorTotal: contract.valorTotal,
        valorCuota: contract.valorCuota,
        payments: contract.payments.map(payment => ({
          id: payment.id,
          cuotaNumber: payment.cuotaNumber,
          amount: payment.amount,
          status: payment.status,
          fechaPago: payment.fechaPago,
          comprobante: payment.comprobante,
          banco: payment.banco,
          observacion: payment.observacion,
          approvedAt: payment.approvedAt
        }))
      }))

      return {
        success: true,
        data: paymentsGrouped
      }
    } catch (error) {
      console.error('Error en getClientPayments:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getPaymentReceipt(clientId: string, paymentId: string) {
    try {
      const payment = await prisma.payment.findFirst({
        where: {
          id: paymentId,
          contract: {
            clientId
          },
          status: 'APROBADO'
        }
      })

      if (!payment) {
        return {
          success: false,
          message: 'Recibo no encontrado o pago no aprobado'
        }
      }

      // Si no existe el recibo, generarlo
      if (!payment.observacion?.includes('Recibo:')) {
        const receiptUrl = await this.receiptService.generateReceipt(
          paymentId, 
          'Sistema automático'
        )
        
        return {
          success: true,
          data: { receiptUrl }
        }
      }

      // Extraer número de recibo de la observación
      const receiptMatch = payment.observacion.match(/Recibo: (REC-\d+-\w+)/)
      if (receiptMatch) {
        const receiptUrl = `/uploads/receipts/${receiptMatch[1]}.pdf`
        return {
          success: true,
          data: { receiptUrl }
        }
      }

      return {
        success: false,
        message: 'Recibo no disponible'
      }
    } catch (error) {
      console.error('Error en getPaymentReceipt:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  // ADMIN OPERATIONS
  async getPendingPayments(tenantId: string, query: PaymentListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        contract: {
          client: {
            tenantId
          }
        },
        status: 'PENDIENTE'
      }

      const [payments, total] = await Promise.all([
        prisma.payment.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'asc' },
          include: {
            contract: {
              include: {
                client: {
                  select: {
                    fullName: true,
                    cedula: true,
                    phone: true
                  }
                },
                lot: {
                  include: {
                    project: {
                      select: {
                        name: true
                      }
                    }
                  }
                }
              }
            }
          }
        }),
        prisma.payment.count({ where })
      ])

      return {
        success: true,
        data: {
          payments,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getPendingPayments:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getAllPayments(tenantId: string, query: PaymentListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        contract: {
          client: {
            tenantId
          }
        }
      }

      if (query.status) {
        where.status = query.status
      }

      if (query.clientId) {
        where.contract.clientId = query.clientId
      }

      if (query.contractId) {
        where.contractId = query.contractId
      }

      if (query.dateFrom || query.dateTo) {
        where.fechaPago = {}
        if (query.dateFrom) {
          where.fechaPago.gte = new Date(query.dateFrom)
        }
        if (query.dateTo) {
          where.fechaPago.lte = new Date(query.dateTo)
        }
      }

      const [payments, total] = await Promise.all([
        prisma.payment.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            contract: {
              include: {
                client: {
                  select: {
                    fullName: true,
                    cedula: true,
                    phone: true
                  }
                },
                lot: {
                  include: {
                    project: {
                      select: {
                        name: true
                      }
                    }
                  }
                }
              }
            }
          }
        }),
        prisma.payment.count({ where })
      ])

      return {
        success: true,
        data: {
          payments,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getAllPayments:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async approvePayment(tenantId: string, paymentId: string, adminName: string, observacion?: string) {
    try {
      const payment = await prisma.payment.findFirst({
        where: {
          id: paymentId,
          contract: {
            client: {
              tenantId
            }
          }
        }
      })

      if (!payment) {
        return {
          success: false,
          message: 'Pago no encontrado'
        }
      }

      if (payment.status !== 'PENDIENTE') {
        return {
          success: false,
          message: 'Solo se pueden aprobar pagos pendientes'
        }
      }

      // Aprobar el pago
      const updatedPayment = await prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: 'APROBADO',
          approvedBy: adminName,
          approvedAt: new Date(),
          observacion
        }
      })

      // Generar recibo PDF automáticamente
      try {
        await this.receiptService.generateReceipt(paymentId, adminName)
      } catch (receiptError) {
        console.error('Error generando recibo:', receiptError)
        // No fallar la aprobación si hay error en el recibo
      }

      return {
        success: true,
        message: 'Pago aprobado exitosamente',
        data: updatedPayment
      }
    } catch (error) {
      console.error('Error en approvePayment:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async rejectPayment(tenantId: string, paymentId: string, observacion: string) {
    try {
      const payment = await prisma.payment.findFirst({
        where: {
          id: paymentId,
          contract: {
            client: {
              tenantId
            }
          }
        }
      })

      if (!payment) {
        return {
          success: false,
          message: 'Pago no encontrado'
        }
      }

      if (payment.status !== 'PENDIENTE') {
        return {
          success: false,
          message: 'Solo se pueden rechazar pagos pendientes'
        }
      }

      const updatedPayment = await prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: 'RECHAZADO',
          observacion
        }
      })

      return {
        success: true,
        message: 'Pago rechazado',
        data: updatedPayment
      }
    } catch (error) {
      console.error('Error en rejectPayment:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }
}