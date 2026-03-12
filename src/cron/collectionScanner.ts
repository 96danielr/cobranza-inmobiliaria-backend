import cron from 'node-cron'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import prisma from '../config/database'
import { WhatsAppService } from '../modules/reminders/whatsappService'
import { DaptaService } from '../modules/reminders/daptaService'

// Configure dayjs with timezone support
dayjs.extend(utc)
dayjs.extend(timezone)

export interface ContractAnalysis {
  contractId: string
  clientId: string
  clientName: string
  clientPhone: string
  tenantId: string
  cuotasPagadas: number
  proximaCuota: number
  fechaVencimientoActual: Date
  diasParaVencimiento: number
  diasMora: number
  monto: number
  loteInfo: {
    manzana: string
    nomenclatura: string
    proyecto: string
  }
  accionRequerida?: string
}

export class CollectionScanner {
  private whatsAppService: WhatsAppService
  private daptaService: DaptaService
  private timezone: string
  private isActive: boolean = false

  constructor() {
    this.whatsAppService = new WhatsAppService()
    this.daptaService = new DaptaService()
    this.timezone = process.env.CRON_TIMEZONE || 'America/Bogota'
  }

  async scanAllContracts(): Promise<{
    totalScanned: number
    actionsExecuted: number
    errors: string[]
    summary: Record<string, number>
  }> {
    const startTime = dayjs().tz(this.timezone)
    console.log(`\n🔍 Iniciando escaneo de cartera - ${startTime.format('YYYY-MM-DD HH:mm:ss')} (${this.timezone})`)

    const errors: string[] = []
    let totalScanned = 0
    let actionsExecuted = 0
    const summary: Record<string, number> = {}

    try {
      // Get all active contracts with their payments and client info
      const contracts = await prisma.contract.findMany({
        where: {
          status: 'ACTIVO'
        },
        include: {
          client: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              tenantId: true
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
          },
          payments: {
            where: {
              status: 'APROBADO'
            },
            orderBy: {
              cuotaNumber: 'asc'
            }
          }
        }
      })

      console.log(`📊 Encontrados ${contracts.length} contratos activos`)

      for (const contract of contracts) {
        totalScanned++

        try {
          const analysis = this.analyzeContract(contract)
          
          console.log(`\n📋 Analizando contrato ${contract.id}:`)
          console.log(`   Cliente: ${analysis.clientName}`)
          console.log(`   Cuotas pagadas: ${analysis.cuotasPagadas}/${contract.totalCuotas}`)
          console.log(`   Próximo vencimiento: ${dayjs(analysis.fechaVencimientoActual).format('YYYY-MM-DD')}`)
          console.log(`   Días para vencimiento: ${analysis.diasParaVencimiento}`)
          console.log(`   Días de mora: ${analysis.diasMora}`)

          // Determine required action
          const action = this.determineAction(analysis)
          
          if (action) {
            console.log(`   ⚡ Acción requerida: ${action}`)

            // Check if we already sent this type of reminder recently (avoid duplicates)
            const recentReminder = await this.checkRecentReminder(contract.id, action)
            
            if (recentReminder) {
              console.log(`   ⏭️  Saltando - ya enviado en los últimos 25 días`)
              continue
            }

            // Execute the action
            const actionResult = await this.executeAction(action, analysis)
            
            if (actionResult.success) {
              actionsExecuted++
              summary[action] = (summary[action] || 0) + 1
              console.log(`   ✅ Acción ejecutada exitosamente`)
            } else {
              errors.push(`${contract.id}: Error en ${action} - ${actionResult.error}`)
              console.log(`   ❌ Error ejecutando acción: ${actionResult.error}`)
            }

          } else {
            console.log(`   ✨ No requiere acción`)
          }

        } catch (contractError) {
          const errorMsg = `Error procesando contrato ${contract.id}: ${contractError instanceof Error ? contractError.message : 'Error desconocido'}`
          errors.push(errorMsg)
          console.error(`   ❌ ${errorMsg}`)
        }
      }

      const endTime = dayjs().tz(this.timezone)
      const duration = endTime.diff(startTime, 'seconds')

      console.log(`\n📈 Escaneo completado en ${duration}s:`)
      console.log(`   📋 Contratos escaneados: ${totalScanned}`)
      console.log(`   ⚡ Acciones ejecutadas: ${actionsExecuted}`)
      console.log(`   ❌ Errores: ${errors.length}`)
      console.log(`   📊 Resumen por acción:`, summary)

      if (errors.length > 0) {
        console.log(`\n🚨 Errores encontrados:`)
        errors.forEach(error => console.log(`   - ${error}`))
      }

      return {
        totalScanned,
        actionsExecuted,
        errors,
        summary
      }

    } catch (error) {
      console.error('Error crítico en el escaneo:', error)
      throw error
    }
  }

  private analyzeContract(contract: any): ContractAnalysis {
    const cuotasPagadas = contract.payments.length
    const proximaCuota = cuotasPagadas + 1

    // Calculate next due date based on payments made and payment day
    const fechaInicio = dayjs(contract.fechaInicioCuotas)
    const fechaVencimientoActual = fechaInicio.add(cuotasPagadas, 'month').date(contract.diaPago)

    const hoy = dayjs().tz(this.timezone).startOf('day')
    const vencimiento = fechaVencimientoActual.startOf('day')
    
    const diasParaVencimiento = vencimiento.diff(hoy, 'days')
    const diasMora = diasParaVencimiento < 0 ? Math.abs(diasParaVencimiento) : 0

    return {
      contractId: contract.id,
      clientId: contract.client.id,
      clientName: contract.client.fullName,
      clientPhone: contract.client.phone,
      tenantId: contract.client.tenantId,
      cuotasPagadas,
      proximaCuota,
      fechaVencimientoActual: fechaVencimientoActual.toDate(),
      diasParaVencimiento,
      diasMora,
      monto: Number(contract.valorCuota),
      loteInfo: {
        manzana: contract.lot.manzana,
        nomenclatura: contract.lot.nomenclatura,
        proyecto: contract.lot.project.name
      }
    }
  }

  private determineAction(analysis: ContractAnalysis): string | null {
    const { diasParaVencimiento, diasMora } = analysis

    // Priority order: exact day matches
    if (diasParaVencimiento === 5) return 'WHATSAPP_REMINDER'
    if (diasParaVencimiento === 0) return 'WHATSAPP_DUE'
    if (diasMora === 3) return 'WHATSAPP_COBRO1'
    if (diasMora === 10) return 'WHATSAPP_COBRO2'
    if (diasMora === 14) return 'WHATSAPP_PRE_CALL'
    if (diasMora === 15) return 'AI_CALL'

    return null
  }

  private async checkRecentReminder(contractId: string, type: string): Promise<boolean> {
    const twentyFiveDaysAgo = dayjs().subtract(25, 'days').toDate()

    const recentReminder = await prisma.reminderLog.findFirst({
      where: {
        contractId,
        type: type as any,
        createdAt: {
          gte: twentyFiveDaysAgo
        }
      }
    })

    return !!recentReminder
  }

  private async executeAction(action: string, analysis: ContractAnalysis): Promise<{success: boolean, error?: string}> {
    try {
      let result: any

      if (action.startsWith('WHATSAPP_')) {
        // Execute WhatsApp action
        result = await this.whatsAppService.sendWhatsAppMessage({
          phone: analysis.clientPhone,
          templateName: action,
          variables: {
            nombre: analysis.clientName,
            cuotaNumber: analysis.proximaCuota,
            monto: analysis.monto,
            manzana: analysis.loteInfo.manzana,
            nomenclatura: analysis.loteInfo.nomenclatura,
            fechaVencimiento: dayjs(analysis.fechaVencimientoActual).format('DD/MM/YYYY')
          }
        })
      } else if (action === 'AI_CALL') {
        // Execute AI call action
        result = await this.daptaService.triggerAICall({
          phone: analysis.clientPhone,
          clientName: analysis.clientName,
          amount: analysis.monto,
          diasMora: analysis.diasMora,
          contractId: analysis.contractId
        })
      } else {
        return { success: false, error: `Acción desconocida: ${action}` }
      }

      // Log the reminder
      await prisma.reminderLog.create({
        data: {
          contractId: analysis.contractId,
          clientId: analysis.clientId,
          type: action as any,
          status: result.success ? 'SENT' : 'SENT', // Will be updated by callbacks
          scheduledDate: new Date(),
          sentAt: new Date(),
          result: {
            success: result.success,
            messageId: result.messageId || result.callId,
            error: result.error,
            analysis: {
              diasParaVencimiento: analysis.diasParaVencimiento,
              diasMora: analysis.diasMora,
              monto: analysis.monto
            }
          }
        }
      })

      return { success: result.success, error: result.error }

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido'
      }
    }
  }

  // Check if cron is running
  isRunning(): boolean {
    return this.isActive
  }

  // Initialize the cron job
  startCronJob(): void {
    console.log(`🕐 Iniciando cron job de cobranza - todos los días a las 7:00 AM (${this.timezone})`)

    // Schedule for 7:00 AM Colombia time every day
    cron.schedule('0 7 * * *', async () => {
      try {
        await this.scanAllContracts()
      } catch (error) {
        console.error('Error en cron job de cobranza:', error)
      }
    }, {
      scheduled: true,
      timezone: this.timezone
    } as any)

    this.isActive = true
    console.log('✅ Cron job de cobranza configurado exitosamente')
  }

  // Manual trigger method
  async triggerManualScan(): Promise<any> {
    console.log('🚀 Ejecutando escaneo manual de cartera...')
    return await this.scanAllContracts()
  }
}

// Export singleton instance
export const collectionScanner = new CollectionScanner()