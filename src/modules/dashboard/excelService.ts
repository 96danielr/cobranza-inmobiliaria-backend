import * as XLSX from 'xlsx'
import dayjs from 'dayjs'
import prisma from '../../config/database'
import { DashboardService } from './service'

export class ExcelService {
  private dashboardService: DashboardService

  constructor() {
    this.dashboardService = new DashboardService()
  }

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount)
  }

  private createStyledWorkbook(): XLSX.WorkBook {
    return XLSX.utils.book_new()
  }

  private addResumenSheet(workbook: XLSX.WorkBook, summary: any): void {
    const data = [
      ['RESUMEN DE CARTERA', '', '', ''],
      ['', '', '', ''],
      ['CARTERA GENERAL', '', '', ''],
      ['Valor Total Cartera', this.formatCurrency(summary.cartera.valorTotalCartera), '', ''],
      ['Total Recaudado', this.formatCurrency(summary.cartera.totalRecaudado), '', ''],
      ['Total Pendiente', this.formatCurrency(summary.cartera.totalPendiente), '', ''],
      ['Porcentaje Recaudo', `${summary.cartera.porcentajeRecaudo}%`, '', ''],
      ['', '', '', ''],
      ['DISTRIBUCIÓN DE MORA', '', '', ''],
      ['Total Contratos Activos', summary.mora.totalContratosActivos, '', ''],
      ['Contratos al Día', summary.mora.contratosAlDia, '', ''],
      ['Mora 1-15 días', summary.mora.contratosMora1a15, '', ''],
      ['Mora 16-30 días', summary.mora.contratosMora16a30, '', ''],
      ['Mora 31-60 días', summary.mora.contratosMora31a60, '', ''],
      ['Mora 60+ días', summary.mora.contratosMora60plus, '', ''],
      ['Porcentaje en Mora', `${summary.mora.porcentajeMora}%`, '', ''],
      ['Dinero en Mora', this.formatCurrency(summary.mora.dineroEnMora), '', ''],
      ['', '', '', ''],
      ['RECAUDO MENSUAL', '', '', ''],
      ['Mes Actual', this.formatCurrency(summary.recaudoMensual.mesActual), '', ''],
      ['Mes Anterior', this.formatCurrency(summary.recaudoMensual.mesAnterior), '', ''],
      ['Variación', `${summary.recaudoMensual.variacion}%`, '', ''],
      ['', '', '', ''],
      ['OPERACIÓN', '', '', ''],
      ['Comprobantes Pendientes', summary.operacion.comprobantesPendientes, '', ''],
      ['Clientes Escalados', summary.operacion.clientesEscalados, '', ''],
      ['WhatsApp Enviados (Mes)', summary.operacion.whatsappEnviadosMes, '', ''],
      ['Llamadas AI (Mes)', summary.operacion.llamadasAIMes, '', '']
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    
    // Set column widths
    worksheet['!cols'] = [
      { width: 25 },
      { width: 20 },
      { width: 10 },
      { width: 10 }
    ]

    // Add to workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Resumen')
  }

  private async addMorososSheet(workbook: XLSX.WorkBook, tenantId: string): Promise<void> {
    const morosData = await this.dashboardService.getRankingMorosos(tenantId, 1, 1000)
    
    if (!morosData.success || !morosData.data) {
      return
    }

    const headers = [
      'Cliente',
      'Cédula',
      'Teléfono',
      'Lote',
      'Valor Cuota',
      'Cuotas Pendientes',
      'Días Mora',
      'Monto Vencido',
      'Comportamiento',
      'Último Contacto',
      'Tipo Contacto'
    ]

    const data = [
      headers,
      ...morosData.data.morosos.map(moroso => [
        moroso.clientName,
        moroso.cedula,
        moroso.phone,
        moroso.lote,
        this.formatCurrency(moroso.valorCuota),
        moroso.cuotasPendientes,
        moroso.diasMora,
        this.formatCurrency(moroso.montoVencido),
        moroso.behaviorTag,
        moroso.ultimoContacto ? dayjs(moroso.ultimoContacto).format('DD/MM/YYYY') : 'N/A',
        moroso.ultimoContactoTipo || 'N/A'
      ])
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    
    // Set column widths
    worksheet['!cols'] = [
      { width: 25 }, { width: 15 }, { width: 15 }, { width: 10 },
      { width: 15 }, { width: 15 }, { width: 12 }, { width: 18 },
      { width: 15 }, { width: 15 }, { width: 15 }
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Morosos')
  }

  private async addPagosDelMesSheet(workbook: XLSX.WorkBook, tenantId: string): Promise<void> {
    const inicioMes = dayjs().startOf('month').toDate()
    const finMes = dayjs().endOf('month').toDate()

    const payments = await prisma.payment.findMany({
      where: {
        status: 'APROBADO',
        fechaPago: {
          gte: inicioMes,
          lte: finMes
        },
        contract: {
          client: { tenantId }
        }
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
      },
      orderBy: { fechaPago: 'desc' }
    })

    const headers = [
      'Fecha',
      'Cliente',
      'Cédula',
      'Proyecto',
      'Lote',
      'Cuota #',
      'Monto',
      'Banco',
      'Aprobado Por',
      'Fecha Aprobación'
    ]

    const data = [
      headers,
      ...payments.map(payment => [
        payment.fechaPago ? dayjs(payment.fechaPago).format('DD/MM/YYYY') : 'N/A',
        payment.contract.client.fullName,
        payment.contract.client.cedula,
        payment.contract.lot.project.name,
        `${payment.contract.lot.manzana}-${payment.contract.lot.nomenclatura}`,
        payment.cuotaNumber,
        this.formatCurrency(Number(payment.amount)),
        payment.banco || 'N/A',
        payment.approvedBy || 'N/A',
        payment.approvedAt ? dayjs(payment.approvedAt).format('DD/MM/YYYY HH:mm') : 'N/A'
      ])
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    
    // Set column widths
    worksheet['!cols'] = [
      { width: 12 }, { width: 25 }, { width: 15 }, { width: 20 },
      { width: 10 }, { width: 10 }, { width: 15 }, { width: 15 },
      { width: 20 }, { width: 18 }
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Pagos del Mes')
  }

  private async addGestionesSheet(workbook: XLSX.WorkBook, tenantId: string): Promise<void> {
    const inicioMes = dayjs().startOf('month').toDate()
    const finMes = dayjs().endOf('month').toDate()

    const reminders = await prisma.reminderLog.findMany({
      where: {
        client: { tenantId },
        createdAt: {
          gte: inicioMes,
          lte: finMes
        }
      },
      include: {
        client: {
          select: {
            fullName: true,
            cedula: true
          }
        },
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
      },
      orderBy: { createdAt: 'desc' }
    })

    const headers = [
      'Fecha',
      'Cliente',
      'Cédula',
      'Proyecto',
      'Lote',
      'Tipo Gestión',
      'Estado',
      'Fecha Programada',
      'Fecha Enviado',
      'Resultado'
    ]

    const data = [
      headers,
      ...reminders.map(reminder => [
        dayjs(reminder.createdAt).format('DD/MM/YYYY HH:mm'),
        reminder.client.fullName,
        reminder.client.cedula,
        reminder.contract.lot.project.name,
        `${reminder.contract.lot.manzana}-${reminder.contract.lot.nomenclatura}`,
        reminder.type.replace('_', ' '),
        reminder.status.replace('_', ' '),
        reminder.scheduledDate ? dayjs(reminder.scheduledDate).format('DD/MM/YYYY') : 'N/A',
        reminder.sentAt ? dayjs(reminder.sentAt).format('DD/MM/YYYY HH:mm') : 'N/A',
        reminder.result ? JSON.stringify(reminder.result).substring(0, 50) + '...' : 'N/A'
      ])
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    
    // Set column widths
    worksheet['!cols'] = [
      { width: 18 }, { width: 25 }, { width: 15 }, { width: 20 },
      { width: 10 }, { width: 20 }, { width: 15 }, { width: 15 },
      { width: 18 }, { width: 30 }
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Gestiones')
  }

  async generateCarteraExcel(tenantId: string): Promise<Buffer> {
    try {
      // Get dashboard summary
      const summaryResult = await this.dashboardService.getDashboardSummary(tenantId)
      if (!summaryResult.success || !summaryResult.data) {
        throw new Error('Error obteniendo resumen del dashboard')
      }

      // Create workbook
      const workbook = this.createStyledWorkbook()

      // Add sheets
      this.addResumenSheet(workbook, summaryResult.data)
      await this.addMorososSheet(workbook, tenantId)
      await this.addPagosDelMesSheet(workbook, tenantId)
      await this.addGestionesSheet(workbook, tenantId)

      // Generate buffer
      const buffer = XLSX.write(workbook, { 
        type: 'buffer', 
        bookType: 'xlsx',
        compression: true
      })

      return buffer

    } catch (error) {
      console.error('Error generando Excel de cartera:', error)
      throw new Error('Error generando archivo Excel')
    }
  }

  getFileName(): string {
    const fecha = dayjs().format('YYYY-MM-DD')
    return `cartera-${fecha}.xlsx`
  }
}