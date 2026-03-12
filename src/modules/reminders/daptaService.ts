import axios from 'axios'
import prisma from '../../config/database'

export interface AICallRequest {
  phone: string
  clientName: string
  amount: number
  diasMora: number
  contractId: string
}

export interface AICallResponse {
  success: boolean
  callId?: string
  error?: string
}

export interface DaptaCallbackData {
  contractId: string
  status: 'ANSWERED' | 'NO_ANSWER' | 'COMMITTED' | 'ESCALATED'
  committedDate?: string
  notes?: string
}

export class DaptaService {
  private readonly webhookUrl: string
  private readonly apiKey: string
  private readonly enabled: boolean
  private readonly appUrl: string

  constructor() {
    this.webhookUrl = process.env.DAPTA_WEBHOOK_URL || 'https://api.dapta.ai/v1/calls'
    this.apiKey = process.env.DAPTA_API_KEY || ''
    this.enabled = process.env.DAPTA_ENABLED === 'true'
    this.appUrl = process.env.APP_URL || 'http://localhost:3000'
  }

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount)
  }

  async triggerAICall({ phone, clientName, amount, diasMora, contractId }: AICallRequest): Promise<AICallResponse> {
    try {
      // Clean phone number
      const cleanPhone = phone.replace(/[\s\-\+]/g, '')
      
      const callbackUrl = `${this.appUrl}/api/reminders/dapta-callback`
      
      console.log(`🤖 Llamada AI Dapta para ${clientName} (${cleanPhone}):`)
      console.log(`   Mora: ${diasMora} días | Monto: ${this.formatCurrency(amount)}`)
      console.log(`   Callback: ${callbackUrl}`)

      if (!this.enabled) {
        console.log(`   ⚠️  Llamada SIMULADA - DAPTA_ENABLED=false`)
        return {
          success: true,
          callId: `sim_call_${Date.now()}_${contractId}`
        }
      }

      // Prepare call script/context for Dapta AI
      const callContext = {
        clientName,
        amountDue: this.formatCurrency(amount),
        daysPastDue: diasMora,
        company: 'Inmobiliaria Alicante',
        callObjective: 'Recordar pago pendiente y establecer compromiso de pago',
        escalationRules: [
          'Si el cliente se compromete a una fecha específica, registrar la fecha',
          'Si el cliente es evasivo o agresivo, escalar a humano',
          'Si no contesta, intentar hasta 3 veces'
        ]
      }

      // Real Dapta API call
      const response = await axios.post(this.webhookUrl, {
        phone: cleanPhone,
        clientName,
        amount,
        diasMora,
        contractId,
        callbackUrl,
        context: callContext,
        metadata: {
          timestamp: new Date().toISOString(),
          source: 'cobranza-inmobiliaria'
        }
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'User-Agent': 'CobranzaInmobiliaria/1.0'
        },
        timeout: 15000
      })

      if (response.data && (response.data.success || response.data.callId)) {
        return {
          success: true,
          callId: response.data.callId || response.data.id || `dapta_${Date.now()}`
        }
      } else {
        return {
          success: false,
          error: response.data?.error || 'Error desconocido de Dapta API'
        }
      }

    } catch (error: any) {
      console.error('Error triggering Dapta AI call:', error)
      
      if (axios.isAxiosError(error)) {
        return {
          success: false,
          error: `Error HTTP ${error.response?.status}: ${error.response?.data?.message || error.message}`
        }
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido'
      }
    }
  }

  async handleCallback(callbackData: DaptaCallbackData): Promise<{ success: boolean; message?: string }> {
    try {
      console.log(`📞 Callback de Dapta recibido:`, callbackData)

      // Find the most recent AI_CALL reminder log for this contract
      const reminderLog = await prisma.reminderLog.findFirst({
        where: {
          contractId: callbackData.contractId,
          type: 'AI_CALL'
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      if (!reminderLog) {
        return {
          success: false,
          message: 'ReminderLog no encontrado para este contractId'
        }
      }

      // Map Dapta status to our ReminderStatus enum
      let reminderStatus: string
      switch (callbackData.status) {
        case 'ANSWERED':
          reminderStatus = 'CALL_ANSWERED'
          break
        case 'NO_ANSWER':
          reminderStatus = 'CALL_NO_ANSWER'
          break
        case 'COMMITTED':
          reminderStatus = 'CALL_COMMITTED'
          break
        case 'ESCALATED':
          reminderStatus = 'CALL_ESCALATED'
          break
        default:
          reminderStatus = 'CALL_NO_ANSWER'
      }

      // Update the reminder log with the result
      await prisma.reminderLog.update({
        where: { id: reminderLog.id },
        data: {
          status: reminderStatus as any,
          result: {
            callbackData: callbackData as any,
            processedAt: new Date().toISOString()
          }
        }
      })

      // If client committed to a specific date, create a follow-up reminder
      if (callbackData.status === 'COMMITTED' && callbackData.committedDate) {
        const committedDate = new Date(callbackData.committedDate)
        
        // Create a follow-up reminder for 1 day after committed date
        const followUpDate = new Date(committedDate)
        followUpDate.setDate(followUpDate.getDate() + 1)

        await prisma.reminderLog.create({
          data: {
            contractId: callbackData.contractId,
            clientId: reminderLog.clientId,
            type: 'WHATSAPP_COBRO2', // Follow up with WhatsApp
            status: 'SENT',
            scheduledDate: followUpDate,
            result: {
              reason: 'Follow-up después de compromiso de pago AI',
              originalCommitment: callbackData.committedDate,
              notes: callbackData.notes
            }
          }
        })

        console.log(`✅ Follow-up programado para ${followUpDate.toISOString()}`)
      }

      // Log escalations for admin attention
      if (callbackData.status === 'ESCALATED' || callbackData.status === 'NO_ANSWER') {
        console.log(`🚨 Contrato ${callbackData.contractId} requiere seguimiento humano: ${callbackData.status}`)
      }

      return {
        success: true,
        message: 'Callback procesado exitosamente'
      }

    } catch (error) {
      console.error('Error processing Dapta callback:', error)
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Error procesando callback'
      }
    }
  }

  // Test method to simulate callback
  async simulateCallback(contractId: string, status: DaptaCallbackData['status'], notes?: string): Promise<{ success: boolean; message?: string }> {
    const mockCallback: DaptaCallbackData = {
      contractId,
      status,
      notes: notes || `Resultado simulado: ${status}`,
      ...(status === 'COMMITTED' && {
        committedDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() // 2 days from now
      })
    }

    return this.handleCallback(mockCallback)
  }
}