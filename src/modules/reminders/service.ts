import dayjs from 'dayjs'
import prisma from '../../config/database'
import { DaptaService } from './daptaService'
import { collectionScanner } from '../../cron/collectionScanner'

export interface ReminderListQuery {
  type?: string
  status?: string
  clientId?: string
  contractId?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  limit?: number
}

export interface ManualReminderRequest {
  contractId: string
  notes: string
  result: string
}

export interface ReminderStats {
  totalWhatsAppSent: number
  totalAICalls: number
  callsAnswered: number
  callsNotAnswered: number
  clientsCommitted: number
  clientsEscalated: number
  effectivenessRate: number
}

export class ReminderService {
  private daptaService: DaptaService

  constructor() {
    this.daptaService = new DaptaService()
  }

  async getReminderLogs(tenantId: string, query: ReminderListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        client: {
          tenantId
        }
      }

      if (query.type) {
        where.type = query.type
      }

      if (query.status) {
        where.status = query.status
      }

      if (query.clientId) {
        where.clientId = query.clientId
      }

      if (query.contractId) {
        where.contractId = query.contractId
      }

      if (query.dateFrom || query.dateTo) {
        where.createdAt = {}
        if (query.dateFrom) {
          where.createdAt.gte = new Date(query.dateFrom)
        }
        if (query.dateTo) {
          where.createdAt.lte = new Date(query.dateTo)
        }
      }

      const [logs, total] = await Promise.all([
        prisma.reminderLog.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            client: {
              select: {
                fullName: true,
                cedula: true,
                phone: true
              }
            },
            contract: {
              include: {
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
        prisma.reminderLog.count({ where })
      ])

      return {
        success: true,
        data: {
          logs,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getReminderLogs:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getEscalatedContracts(tenantId: string) {
    try {
      // Get contracts that were escalated or had no answer on AI calls
      const escalatedLogs = await prisma.reminderLog.findMany({
        where: {
          client: {
            tenantId
          },
          type: 'AI_CALL',
          status: {
            in: ['CALL_ESCALATED', 'CALL_NO_ANSWER']
          }
        },
        include: {
          client: {
            select: {
              id: true,
              fullName: true,
              cedula: true,
              phone: true,
              behaviorTag: true
            }
          },
          contract: {
            include: {
              lot: {
                include: {
                  project: {
                    select: {
                      name: true
                    }
                  }
                }
              },
              payments: {
                where: {
                  status: 'APROBADO'
                }
              }
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      // Calculate additional info for each contract
      const escalatedContracts = escalatedLogs.map(log => {
        const cuotasPagadas = log.contract.payments.length
        const fechaInicio = dayjs(log.contract.fechaInicioCuotas)
        const fechaVencimientoActual = fechaInicio.add(cuotasPagadas, 'month').date(log.contract.diaPago)
        const diasMora = Math.max(0, dayjs().diff(fechaVencimientoActual, 'days'))

        return {
          ...log,
          contractInfo: {
            cuotasPagadas,
            totalCuotas: log.contract.totalCuotas,
            diasMora,
            montoVencido: Number(log.contract.valorCuota),
            fechaUltimaGestion: log.createdAt
          }
        }
      })

      return {
        success: true,
        data: escalatedContracts
      }
    } catch (error) {
      console.error('Error en getEscalatedContracts:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async createManualReminder(tenantId: string, data: ManualReminderRequest) {
    try {
      // Verify contract belongs to tenant
      const contract = await prisma.contract.findFirst({
        where: {
          id: data.contractId,
          client: {
            tenantId
          }
        },
        include: {
          client: true
        }
      })

      if (!contract) {
        return {
          success: false,
          message: 'Contrato no encontrado'
        }
      }

      // Create manual reminder log
      const reminderLog = await prisma.reminderLog.create({
        data: {
          contractId: data.contractId,
          clientId: contract.clientId,
          type: 'MANUAL_CALL' as any,
          status: 'CALL_ANSWERED',
          scheduledDate: new Date(),
          sentAt: new Date(),
          result: {
            type: 'manual',
            notes: data.notes,
            result: data.result,
            createdBy: 'admin'
          }
        }
      })

      return {
        success: true,
        message: 'Gestión manual registrada exitosamente',
        data: reminderLog
      }
    } catch (error) {
      console.error('Error en createManualReminder:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getMonthlyStats(tenantId: string): Promise<{success: boolean, data?: ReminderStats, message?: string}> {
    try {
      const startOfMonth = dayjs().startOf('month').toDate()
      const endOfMonth = dayjs().endOf('month').toDate()

      // Get all reminder logs for current month
      const monthlyLogs = await prisma.reminderLog.findMany({
        where: {
          client: {
            tenantId
          },
          createdAt: {
            gte: startOfMonth,
            lte: endOfMonth
          }
        }
      })

      // Calculate statistics
      const whatsAppLogs = monthlyLogs.filter(log => log.type.startsWith('WHATSAPP_'))
      const aiCallLogs = monthlyLogs.filter(log => log.type === 'AI_CALL')
      const callsAnswered = aiCallLogs.filter(log => log.status === 'CALL_ANSWERED').length
      const callsNotAnswered = aiCallLogs.filter(log => log.status === 'CALL_NO_ANSWER').length
      const clientsCommitted = aiCallLogs.filter(log => log.status === 'CALL_COMMITTED').length
      const clientsEscalated = aiCallLogs.filter(log => log.status === 'CALL_ESCALATED').length

      // Calculate effectiveness: clients who paid after reminder
      // This is a complex calculation that would require checking payments after reminder dates
      // For now, we'll use a simple approximation based on committed clients
      const totalReminders = monthlyLogs.length
      const effectivenessRate = totalReminders > 0 
        ? Math.round((clientsCommitted / totalReminders) * 100) 
        : 0

      const stats: ReminderStats = {
        totalWhatsAppSent: whatsAppLogs.length,
        totalAICalls: aiCallLogs.length,
        callsAnswered,
        callsNotAnswered,
        clientsCommitted,
        clientsEscalated,
        effectivenessRate
      }

      return {
        success: true,
        data: stats
      }
    } catch (error) {
      console.error('Error en getMonthlyStats:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async triggerManualScan(): Promise<{success: boolean, data?: any, message?: string}> {
    try {
      console.log('🚀 Ejecutando escaneo manual desde API...')
      
      const result = await collectionScanner.triggerManualScan()
      
      return {
        success: true,
        message: 'Escaneo manual completado exitosamente',
        data: result
      }
    } catch (error) {
      console.error('Error en triggerManualScan:', error)
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error ejecutando escaneo manual'
      }
    }
  }

  async handleDaptaCallback(callbackData: any): Promise<{success: boolean, message?: string}> {
    try {
      return await this.daptaService.handleCallback(callbackData)
    } catch (error) {
      console.error('Error en handleDaptaCallback:', error)
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error procesando callback'
      }
    }
  }
}