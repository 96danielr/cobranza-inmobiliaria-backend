import prisma from '../../config/database'
import dayjs from 'dayjs'

interface Notification {
  type: 'VENCIMIENTO' | 'MORA' | 'PAGO_PENDIENTE' | 'PAGO_RECHAZADO'
  message: string
  date: string
}

interface ContractSummary {
  id: string
  lote: {
    manzana: string
    nomenclatura: string
    areaTotalM2: number
    proyecto: string
  }
  valorTotal: number
  valorCuota: number
  diaPago: number
  totalCuotas: number
  cuotasPagadas: number
  cuotasPendientes: number
  totalPagado: number
  totalPendiente: number
  porcentajePagado: number
  proximoVencimiento: string | null
  diasMora: number
  status: string
}

interface PortalHomeData {
  client: {
    fullName: string
    cedula: string
    phone: string
  }
  contracts: ContractSummary[]
  notifications: Notification[]
}

interface Cuota {
  numero: number
  fechaVencimiento: string
  monto: number
  status: 'PAGADA' | 'PENDIENTE' | 'VENCIDA'
  fechaPago?: string
  observaciones?: string
}

interface ContractDetail {
  id: string
  lote: {
    manzana: string
    nomenclatura: string
    areaTotalM2: number
    valorTotalLote: number
    proyecto: string
    ubicacion: string
  }
  valorTotal: number
  valorCuota: number
  diaPago: number
  totalCuotas: number
  fechaContrato: string
  fechaInicioCuotas: string
  cuotasPagadas: number
  totalPagado: number
  porcentajePagado: number
  status: string
  planPagos: Cuota[]
}

export class PortalService {
  
  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount)
  }

  private calculateDiasMora(fechaVencimiento: Date): number {
    const hoy = dayjs()
    const vencimiento = dayjs(fechaVencimiento)
    
    if (hoy.isAfter(vencimiento, 'day')) {
      return hoy.diff(vencimiento, 'day')
    }
    return 0
  }

  private generateNotifications(contracts: ContractSummary[], payments: any[]): Notification[] {
    const notifications: Notification[] = []
    const hoy = dayjs()

    // Verificar cuotas por vencer en 5 días o menos
    contracts.forEach(contract => {
      if (contract.proximoVencimiento) {
        const vencimiento = dayjs(contract.proximoVencimiento)
        const diasHastaVencimiento = vencimiento.diff(hoy, 'day')
        
        if (diasHastaVencimiento <= 5 && diasHastaVencimiento >= 0) {
          const cuotaNumero = contract.cuotasPagadas + 1
          notifications.push({
            type: 'VENCIMIENTO',
            message: `Su cuota #${cuotaNumero} de ${this.formatCurrency(contract.valorCuota)} vence el ${vencimiento.format('DD/MM/YYYY')}`,
            date: hoy.toISOString()
          })
        }
      }

      // Verificar mora
      if (contract.diasMora > 0) {
        const cuotaNumero = contract.cuotasPagadas + 1
        notifications.push({
          type: 'MORA',
          message: `Tiene ${contract.diasMora} días de mora en cuota #${cuotaNumero}. Monto: ${this.formatCurrency(contract.valorCuota)}`,
          date: hoy.toISOString()
        })
      }
    })

    // Verificar pagos pendientes
    payments.forEach(payment => {
      if (payment.status === 'PENDIENTE') {
        notifications.push({
          type: 'PAGO_PENDIENTE',
          message: `Su pago de ${this.formatCurrency(Number(payment.amount))} está en revisión`,
          date: dayjs(payment.createdAt).toISOString()
        })
      }

      if (payment.status === 'RECHAZADO') {
        const cuotaNumero = payment.cuotaNumber
        const motivo = payment.observacion || 'Sin observaciones'
        notifications.push({
          type: 'PAGO_RECHAZADO',
          message: `Su pago de cuota #${cuotaNumero} fue rechazado: ${motivo}`,
          date: dayjs(payment.updatedAt).toISOString()
        })
      }
    })

    // Ordenar por fecha descendente y limitar a 10
    return notifications
      .sort((a, b) => dayjs(b.date).diff(dayjs(a.date)))
      .slice(0, 10)
  }

  private generatePlanPagos(contract: any, payments: any[]): Cuota[] {
    const cuotas: Cuota[] = []
    const fechaInicio = dayjs(contract.fechaInicioCuotas)
    const paymentsMap = new Map(payments.map(p => [p.cuotaNumber, p]))
    
    for (let i = 1; i <= contract.totalCuotas; i++) {
      const fechaVencimiento = fechaInicio.add(i - 1, 'month').date(contract.diaPago)
      const payment = paymentsMap.get(i)
      
      let status: 'PAGADA' | 'PENDIENTE' | 'VENCIDA' = 'PENDIENTE'
      let fechaPago: string | undefined
      let observaciones: string | undefined

      if (payment && payment.status === 'APROBADO') {
        status = 'PAGADA'
        fechaPago = dayjs(payment.fechaPago).format('DD/MM/YYYY')
        observaciones = payment.observacion || undefined
      } else if (dayjs().isAfter(fechaVencimiento, 'day')) {
        status = 'VENCIDA'
      }

      cuotas.push({
        numero: i,
        fechaVencimiento: fechaVencimiento.format('DD/MM/YYYY'),
        monto: Number(contract.valorCuota),
        status,
        fechaPago,
        observaciones
      })
    }

    return cuotas
  }

  async getPortalHome(clientId: string): Promise<{ success: boolean; data?: PortalHomeData; message?: string }> {
    try {
      // Obtener cliente
      const client = await prisma.client.findUnique({
        where: { id: clientId },
        select: {
          fullName: true,
          cedula: true,
          phone: true
        }
      })

      if (!client) {
        return { success: false, message: 'Cliente no encontrado' }
      }

      // Obtener contratos con todos los datos necesarios
      const contracts = await prisma.contract.findMany({
        where: { 
          clientId,
          status: 'ACTIVO' 
        },
        include: {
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
              cuotaNumber: true,
              amount: true,
              fechaPago: true
            }
          }
        }
      })

      // Obtener pagos recientes para notificaciones
      const recentPayments = await prisma.payment.findMany({
        where: {
          contract: { clientId },
          status: { in: ['PENDIENTE', 'RECHAZADO'] },
          createdAt: {
            gte: dayjs().subtract(30, 'day').toDate()
          }
        },
        include: {
          contract: {
            select: { id: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      })

      // Procesar contratos
      const contractSummaries: ContractSummary[] = contracts.map(contract => {
        const cuotasPagadas = contract.payments.length
        const totalPagado = contract.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
        const cuotasPendientes = contract.totalCuotas - cuotasPagadas
        const totalPendiente = Number(contract.valorTotal) - totalPagado
        const porcentajePagado = Number(contract.valorTotal) > 0 
          ? Math.round((totalPagado / Number(contract.valorTotal)) * 100) 
          : 0

        // Calcular próximo vencimiento y días de mora
        let proximoVencimiento: string | null = null
        let diasMora = 0

        if (cuotasPendientes > 0) {
          const fechaInicio = dayjs(contract.fechaInicioCuotas)
          const proximaCuota = cuotasPagadas + 1
          const fechaVenc = fechaInicio.add(proximaCuota - 1, 'month').date(contract.diaPago)
          proximoVencimiento = fechaVenc.toISOString()
          diasMora = this.calculateDiasMora(fechaVenc.toDate())
        }

        return {
          id: contract.id,
          lote: {
            manzana: contract.lot.manzana,
            nomenclatura: contract.lot.nomenclatura,
            areaTotalM2: Number(contract.lot.areaTotalM2),
            proyecto: contract.lot.project.name
          },
          valorTotal: Number(contract.valorTotal),
          valorCuota: Number(contract.valorCuota),
          diaPago: contract.diaPago,
          totalCuotas: contract.totalCuotas,
          cuotasPagadas,
          cuotasPendientes,
          totalPagado,
          totalPendiente,
          porcentajePagado,
          proximoVencimiento,
          diasMora,
          status: contract.status
        }
      })

      // Generar notificaciones
      const notifications = this.generateNotifications(contractSummaries, recentPayments)

      const homeData: PortalHomeData = {
        client: {
          fullName: client.fullName,
          cedula: client.cedula,
          phone: client.phone
        },
        contracts: contractSummaries,
        notifications
      }

      return { success: true, data: homeData }

    } catch (error) {
      console.error('Error en getPortalHome:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }

  async getContractDetail(contractId: string, clientId: string): Promise<{ success: boolean; data?: ContractDetail; message?: string }> {
    try {
      // Verificar que el contrato pertenece al cliente
      const contract = await prisma.contract.findFirst({
        where: { 
          id: contractId,
          clientId: clientId 
        },
        include: {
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
            orderBy: { cuotaNumber: 'asc' }
          }
        }
      })

      if (!contract) {
        return { success: false, message: 'Contrato no encontrado' }
      }

      const cuotasPagadas = contract.payments.filter(p => p.status === 'APROBADO').length
      const totalPagado = contract.payments
        .filter(p => p.status === 'APROBADO')
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      
      const porcentajePagado = Number(contract.valorTotal) > 0 
        ? Math.round((totalPagado / Number(contract.valorTotal)) * 100) 
        : 0

      // Generar plan de pagos
      const planPagos = this.generatePlanPagos(contract, contract.payments)

      const contractDetail: ContractDetail = {
        id: contract.id,
        lote: {
          manzana: contract.lot.manzana,
          nomenclatura: contract.lot.nomenclatura,
          areaTotalM2: Number(contract.lot.areaTotalM2),
          valorTotalLote: Number(contract.lot.valorTotal),
          proyecto: contract.lot.project.name,
          ubicacion: contract.lot.project.location
        },
        valorTotal: Number(contract.valorTotal),
        valorCuota: Number(contract.valorCuota),
        diaPago: contract.diaPago,
        totalCuotas: contract.totalCuotas,
        fechaContrato: dayjs(contract.fechaContrato).format('DD/MM/YYYY'),
        fechaInicioCuotas: dayjs(contract.fechaInicioCuotas).format('DD/MM/YYYY'),
        cuotasPagadas,
        totalPagado,
        porcentajePagado,
        status: contract.status,
        planPagos
      }

      return { success: true, data: contractDetail }

    } catch (error) {
      console.error('Error en getContractDetail:', error)
      return { success: false, message: 'Error interno del servidor' }
    }
  }
}