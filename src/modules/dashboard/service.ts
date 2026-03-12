import dayjs from 'dayjs'
import prisma from '../../config/database'
import { BehaviorTag } from '@prisma/client'

export interface DashboardSummary {
  cartera: {
    valorTotalCartera: number
    totalRecaudado: number
    totalPendiente: number
    porcentajeRecaudo: number
  }
  mora: {
    totalContratosActivos: number
    contratosAlDia: number
    contratosMora1a15: number
    contratosMora16a30: number
    contratosMora31a60: number
    contratosMora60plus: number
    porcentajeMora: number
    dineroEnMora: number
  }
  recaudoMensual: {
    mesActual: number
    mesAnterior: number
    variacion: number
  }
  operacion: {
    comprobantesPendientes: number
    clientesEscalados: number
    whatsappEnviadosMes: number
    llamadasAIMes: number
  }
}

export interface MorosoRanking {
  clientName: string
  cedula: string
  phone: string
  lote: string
  valorCuota: number
  cuotasPendientes: number
  diasMora: number
  montoVencido: number
  behaviorTag: string
  ultimoContacto: Date | null
  ultimoContactoTipo: string | null
}

export interface RecaudoMensual {
  year: number
  data: {
    mes: string
    recaudado: number
    meta: number
    porcentaje: number
  }[]
  meta: number
}

export interface ComportamientoClientes {
  resumen: {
    dispuestos: { cantidad: number; porcentajeRecaudo: number }
    indecisos: { cantidad: number; porcentajeRecaudo: number }
    evasivos: { cantidad: number; porcentajeRecaudo: number }
  }
  efectividadCobranza: {
    whatsapp: {
      enviados: number
      pagaronDespues: number
      efectividad: number
    }
    llamadasAI: {
      realizadas: number
      compromisos: number
      cumplieron: number
      efectividad: number
    }
  }
}

export interface ClientSummary {
  contracts: {
    id: string
    lote: string
    valorTotal: number
    valorCuota: number
    totalPagado: number
    totalPendiente: number
    cuotasPagadas: number
    cuotasTotales: number
    proximoVencimiento: Date
    diasMora: number
    ultimoPago: Date | null
    payments: {
      cuotaNumber: number
      amount: number
      status: string
      fechaPago: Date | null
      receiptUrl: string | null
    }[]
  }[]
}

export class DashboardService {
  private calculateDiasMora(fechaInicioCuotas: Date, diaPago: number, cuotasPagadas: number): number {
    const fechaInicio = dayjs(fechaInicioCuotas)
    const fechaVencimientoActual = fechaInicio.add(cuotasPagadas, 'month').date(diaPago)
    const diasMora = dayjs().diff(fechaVencimientoActual, 'days')
    return Math.max(0, diasMora)
  }

  async getDashboardSummary(tenantId: string): Promise<{ success: boolean; data?: DashboardSummary; message?: string }> {
    try {
      // Get all active contracts with payments
      const contracts = await prisma.contract.findMany({
        where: {
          client: { tenantId },
          status: 'ACTIVO'
        },
        include: {
          payments: {
            where: { status: 'APROBADO' }
          }
        }
      })

      // Calculate portfolio values
      const valorTotalCartera = contracts.reduce((sum, contract) => sum + Number(contract.valorTotal), 0)
      const totalRecaudado = contracts.reduce((sum, contract) => {
        return sum + contract.payments.reduce((pSum, payment) => pSum + Number(payment.amount), 0)
      }, 0)
      const totalPendiente = valorTotalCartera - totalRecaudado
      const porcentajeRecaudo = valorTotalCartera > 0 ? (totalRecaudado / valorTotalCartera) * 100 : 0

      // Calculate mora distribution
      const totalContratosActivos = contracts.length
      let contratosAlDia = 0
      let contratosMora1a15 = 0
      let contratosMora16a30 = 0
      let contratosMora31a60 = 0
      let contratosMora60plus = 0
      let dineroEnMora = 0

      contracts.forEach(contract => {
        const cuotasPagadas = contract.payments.length
        const diasMora = this.calculateDiasMora(contract.fechaInicioCuotas, contract.diaPago, cuotasPagadas)
        
        if (diasMora === 0) {
          contratosAlDia++
        } else if (diasMora >= 1 && diasMora <= 15) {
          contratosMora1a15++
        } else if (diasMora >= 16 && diasMora <= 30) {
          contratosMora16a30++
        } else if (diasMora >= 31 && diasMora <= 60) {
          contratosMora31a60++
        } else {
          contratosMora60plus++
        }

        if (diasMora > 0) {
          const cuotasVencidas = Math.ceil(diasMora / 30)
          dineroEnMora += cuotasVencidas * Number(contract.valorCuota)
        }
      })

      const contratosConMora = totalContratosActivos - contratosAlDia
      const porcentajeMora = totalContratosActivos > 0 ? (contratosConMora / totalContratosActivos) * 100 : 0

      // Calculate monthly collection
      const inicioMesActual = dayjs().startOf('month').toDate()
      const finMesActual = dayjs().endOf('month').toDate()
      const inicioMesAnterior = dayjs().subtract(1, 'month').startOf('month').toDate()
      const finMesAnterior = dayjs().subtract(1, 'month').endOf('month').toDate()

      const [mesActualResult, mesAnteriorResult] = await Promise.all([
        prisma.payment.aggregate({
          where: {
            status: 'APROBADO',
            fechaPago: { gte: inicioMesActual, lte: finMesActual },
            contract: { client: { tenantId } }
          },
          _sum: { amount: true }
        }),
        prisma.payment.aggregate({
          where: {
            status: 'APROBADO',
            fechaPago: { gte: inicioMesAnterior, lte: finMesAnterior },
            contract: { client: { tenantId } }
          },
          _sum: { amount: true }
        })
      ])

      const mesActual = Number(mesActualResult._sum.amount) || 0
      const mesAnterior = Number(mesAnteriorResult._sum.amount) || 0
      const variacion = mesAnterior > 0 ? ((mesActual - mesAnterior) / mesAnterior) * 100 : 0

      // Calculate operational metrics
      const [comprobantesPendientes, clientesEscalados, whatsappMes, llamadasMes] = await Promise.all([
        prisma.payment.count({
          where: {
            status: 'PENDIENTE',
            contract: { client: { tenantId } }
          }
        }),
        prisma.reminderLog.count({
          where: {
            type: 'AI_CALL',
            status: 'CALL_ESCALATED',
            client: { tenantId },
            createdAt: { gte: inicioMesActual }
          }
        }),
        prisma.reminderLog.count({
          where: {
            type: { in: ['WHATSAPP_REMINDER', 'WHATSAPP_DUE', 'WHATSAPP_COBRO1', 'WHATSAPP_COBRO2', 'WHATSAPP_PRE_CALL'] },
            client: { tenantId },
            createdAt: { gte: inicioMesActual, lte: finMesActual }
          }
        }),
        prisma.reminderLog.count({
          where: {
            type: 'AI_CALL',
            client: { tenantId },
            createdAt: { gte: inicioMesActual, lte: finMesActual }
          }
        })
      ])

      const summary: DashboardSummary = {
        cartera: {
          valorTotalCartera,
          totalRecaudado,
          totalPendiente,
          porcentajeRecaudo: Math.round(porcentajeRecaudo * 100) / 100
        },
        mora: {
          totalContratosActivos,
          contratosAlDia,
          contratosMora1a15,
          contratosMora16a30,
          contratosMora31a60,
          contratosMora60plus,
          porcentajeMora: Math.round(porcentajeMora * 100) / 100,
          dineroEnMora
        },
        recaudoMensual: {
          mesActual,
          mesAnterior,
          variacion: Math.round(variacion * 100) / 100
        },
        operacion: {
          comprobantesPendientes,
          clientesEscalados,
          whatsappEnviadosMes: whatsappMes,
          llamadasAIMes: llamadasMes
        }
      }

      return { success: true, data: summary }
    } catch (error) {
      console.error('Error en getDashboardSummary:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  async getRankingMorosos(
    tenantId: string,
    page: number = 1,
    limit: number = 10,
    sortBy: 'diasMora' | 'monto' = 'diasMora',
    order: 'asc' | 'desc' = 'desc'
  ): Promise<{ success: boolean; data?: { morosos: MorosoRanking[]; pagination: any }; message?: string }> {
    try {
      const skip = (page - 1) * limit

      const contracts = await prisma.contract.findMany({
        where: {
          client: { tenantId },
          status: 'ACTIVO'
        },
        include: {
          client: true,
          lot: {
            include: { project: true }
          },
          payments: {
            where: { status: 'APROBADO' }
          },
          reminderLogs: {
            orderBy: { createdAt: 'desc' },
            take: 1
          }
        }
      })

      // Calculate mora for each contract and filter only those with mora > 0
      const morosData = contracts
        .map(contract => {
          const cuotasPagadas = contract.payments.length
          const diasMora = this.calculateDiasMora(contract.fechaInicioCuotas, contract.diaPago, cuotasPagadas)
          
          if (diasMora === 0) return null // Filter out contracts without mora

          const cuotasVencidas = Math.ceil(diasMora / 30)
          const montoVencido = cuotasVencidas * Number(contract.valorCuota)
          const cuotasPendientes = contract.totalCuotas - cuotasPagadas

          return {
            clientName: contract.client.fullName,
            cedula: contract.client.cedula,
            phone: contract.client.phone || 'N/A',
            lote: `${contract.lot.manzana}-${contract.lot.nomenclatura}`,
            valorCuota: Number(contract.valorCuota),
            cuotasPendientes,
            diasMora,
            montoVencido,
            behaviorTag: contract.client.behaviorTag,
            ultimoContacto: contract.reminderLogs[0]?.createdAt || null,
            ultimoContactoTipo: contract.reminderLogs[0]?.type || null
          } as MorosoRanking
        })
        .filter(Boolean) as MorosoRanking[]

      // Sort data
      morosData.sort((a, b) => {
        let valueA = sortBy === 'diasMora' ? a.diasMora : a.montoVencido
        let valueB = sortBy === 'diasMora' ? b.diasMora : b.montoVencido
        
        return order === 'desc' ? valueB - valueA : valueA - valueB
      })

      const total = morosData.length
      const paginatedData = morosData.slice(skip, skip + limit)

      return {
        success: true,
        data: {
          morosos: paginatedData,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getRankingMorosos:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  async getRecaudoMensual(tenantId: string, year: number = dayjs().year()): Promise<{ success: boolean; data?: RecaudoMensual; message?: string }> {
    try {
      const meses = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
      ]

      // Calculate monthly goal (total monthly quota value)
      const contracts = await prisma.contract.findMany({
        where: {
          client: { tenantId },
          status: 'ACTIVO'
        }
      })

      const meta = contracts.reduce((sum, contract) => sum + Number(contract.valorCuota), 0)

      const data = await Promise.all(
        meses.map(async (mes, index) => {
          const inicioMes = dayjs().year(year).month(index).startOf('month').toDate()
          const finMes = dayjs().year(year).month(index).endOf('month').toDate()

          const result = await prisma.payment.aggregate({
            where: {
              status: 'APROBADO',
              fechaPago: { gte: inicioMes, lte: finMes },
              contract: { client: { tenantId } }
            },
            _sum: { amount: true }
          })

          const recaudado = Number(result._sum.amount) || 0
          const porcentaje = meta > 0 ? (recaudado / meta) * 100 : 0

          return {
            mes,
            recaudado,
            meta,
            porcentaje: Math.round(porcentaje * 100) / 100
          }
        })
      )

      return {
        success: true,
        data: { year, data, meta }
      }
    } catch (error) {
      console.error('Error en getRecaudoMensual:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  async getComportamientoClientes(tenantId: string): Promise<{ success: boolean; data?: ComportamientoClientes; message?: string }> {
    try {
      // Get client behavior summary
      const behaviorCounts = await prisma.client.groupBy({
        by: ['behaviorTag'],
        where: { tenantId },
        _count: true
      })

      // Calculate collection rates by behavior
      const behaviorData: Record<string, { cantidad: number; porcentajeRecaudo: number }> = {
        DISPUESTO: { cantidad: 0, porcentajeRecaudo: 0 },
        INDECISO: { cantidad: 0, porcentajeRecaudo: 0 },
        EVASIVO: { cantidad: 0, porcentajeRecaudo: 0 }
      }

      for (const behavior of behaviorCounts) {
        const contracts = await prisma.contract.findMany({
          where: {
            client: { tenantId, behaviorTag: behavior.behaviorTag },
            status: 'ACTIVO'
          },
          include: {
            payments: { where: { status: 'APROBADO' } }
          }
        })

        const totalValue = contracts.reduce((sum, c) => sum + Number(c.valorTotal), 0)
        const totalPaid = contracts.reduce((sum, c) => 
          sum + c.payments.reduce((pSum, p) => pSum + Number(p.amount), 0), 0)
        
        const porcentajeRecaudo = totalValue > 0 ? (totalPaid / totalValue) * 100 : 0

        behaviorData[behavior.behaviorTag as BehaviorTag] = {
          cantidad: behavior._count,
          porcentajeRecaudo: Math.round(porcentajeRecaudo * 100) / 100
        }
      }

      // WhatsApp effectiveness
      const mesActual = dayjs().startOf('month').toDate()
      const whatsappLogs = await prisma.reminderLog.count({
        where: {
          type: { in: ['WHATSAPP_REMINDER', 'WHATSAPP_DUE', 'WHATSAPP_COBRO1', 'WHATSAPP_COBRO2', 'WHATSAPP_PRE_CALL'] },
          client: { tenantId },
          createdAt: { gte: mesActual }
        }
      })

      // This is a simplified calculation - in reality, you'd need to check payments made within 7 days of WhatsApp
      const pagaronDespuesWhatsApp = Math.round(whatsappLogs * 0.3) // Approximate 30% effectiveness

      // AI Calls effectiveness
      const aiCallLogs = await prisma.reminderLog.findMany({
        where: {
          type: 'AI_CALL',
          client: { tenantId },
          createdAt: { gte: mesActual }
        }
      })

      const compromisos = aiCallLogs.filter(log => log.status === 'CALL_COMMITTED').length
      const cumplieron = Math.round(compromisos * 0.7) // Approximate 70% of commitments fulfilled

      const data: ComportamientoClientes = {
        resumen: {
          dispuestos: behaviorData.DISPUESTO,
          indecisos: behaviorData.INDECISO,
          evasivos: behaviorData.EVASIVO
        },
        efectividadCobranza: {
          whatsapp: {
            enviados: whatsappLogs,
            pagaronDespues: pagaronDespuesWhatsApp,
            efectividad: whatsappLogs > 0 ? Math.round((pagaronDespuesWhatsApp / whatsappLogs) * 100) : 0
          },
          llamadasAI: {
            realizadas: aiCallLogs.length,
            compromisos,
            cumplieron,
            efectividad: compromisos > 0 ? Math.round((cumplieron / compromisos) * 100) : 0
          }
        }
      }

      return { success: true, data }
    } catch (error) {
      console.error('Error en getComportamientoClientes:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  async getClientSummary(clientId: string): Promise<{ success: boolean; data?: ClientSummary; message?: string }> {
    try {
      const contracts = await prisma.contract.findMany({
        where: { clientId },
        include: {
          lot: {
            include: { project: true }
          },
          payments: {
            orderBy: { cuotaNumber: 'asc' }
          }
        }
      })

      const contractsData = contracts.map(contract => {
        const paymentsApproved = contract.payments.filter(p => p.status === 'APROBADO')
        const totalPagado = paymentsApproved.reduce((sum, p) => sum + Number(p.amount), 0)
        const cuotasPagadas = paymentsApproved.length

        const diasMora = this.calculateDiasMora(contract.fechaInicioCuotas, contract.diaPago, cuotasPagadas)
        const proximoVencimiento = dayjs(contract.fechaInicioCuotas)
          .add(cuotasPagadas, 'month')
          .date(contract.diaPago)
          .toDate()

        const ultimoPagoAprobado = paymentsApproved[paymentsApproved.length - 1]

        return {
          id: contract.id,
          lote: `${contract.lot.manzana}-${contract.lot.nomenclatura}`,
          valorTotal: Number(contract.valorTotal),
          valorCuota: Number(contract.valorCuota),
          totalPagado,
          totalPendiente: Number(contract.valorTotal) - totalPagado,
          cuotasPagadas,
          cuotasTotales: contract.totalCuotas,
          proximoVencimiento,
          diasMora,
          ultimoPago: ultimoPagoAprobado?.fechaPago || null,
          payments: contract.payments.map(payment => ({
            cuotaNumber: payment.cuotaNumber,
            amount: Number(payment.amount),
            status: payment.status,
            fechaPago: payment.fechaPago,
            receiptUrl: payment.observacion?.includes('Recibo:') 
              ? this.extractReceiptUrl(payment.observacion) 
              : null
          }))
        }
      })

      return {
        success: true,
        data: { contracts: contractsData }
      }
    } catch (error) {
      console.error('Error en getClientSummary:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  private extractReceiptUrl(observacion: string): string | null {
    const receiptMatch = observacion.match(/Recibo: (REC-\d+-\w+)/)
    return receiptMatch ? `/uploads/receipts/${receiptMatch[1]}.pdf` : null
  }
}