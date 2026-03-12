import axios from 'axios'

export interface WhatsAppMessage {
  phone: string
  templateName: string
  variables: Record<string, any>
}

export interface WhatsAppResponse {
  success: boolean
  messageId?: string
  error?: string
}

export class WhatsAppService {
  private readonly apiUrl: string
  private readonly apiKey: string
  private readonly enabled: boolean

  constructor() {
    this.apiUrl = process.env.WHATSAPP_API_URL || 'https://api.wati.io/v1'
    this.apiKey = process.env.WHATSAPP_API_KEY || ''
    this.enabled = process.env.WHATSAPP_ENABLED === 'true'
  }

  // Template constants
  private readonly templates = {
    WHATSAPP_REMINDER: "Hola {nombre}, le recordamos que su cuota #{cuotaNumber} de ${monto} del lote {manzana}-{nomenclatura} vence el {fechaVencimiento}. Ingrese a {portalUrl} para ver su estado de cuenta.",
    
    WHATSAPP_DUE: "Hola {nombre}, hoy vence su cuota #{cuotaNumber} de ${monto}. Si ya realizó el pago, por favor reporte su comprobante en {portalUrl}. Gracias.",
    
    WHATSAPP_COBRO1: "Hola {nombre}, su cuota #{cuotaNumber} de ${monto} tiene 3 días de vencida. Evite recargos reportando su pago en {portalUrl}.",
    
    WHATSAPP_COBRO2: "Hola {nombre}, tiene 10 días de mora en su cuota #{cuotaNumber} de ${monto} del lote {manzana}-{nomenclatura}. Es importante ponerse al día. Contáctenos o reporte su pago en {portalUrl}.",
    
    WHATSAPP_PRE_CALL: "Hola {nombre}, debido a que tiene 14 días de mora en su cuota, mañana lo contactaremos telefónicamente para tratar su obligación pendiente de ${monto}."
  }

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount)
  }

  private replaceVariables(template: string, variables: Record<string, any>): string {
    let message = template

    // Replace currency amounts
    if (variables.monto) {
      message = message.replace(/\$\{monto\}/g, this.formatCurrency(variables.monto))
    }

    // Replace other variables
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`\\{${key}\\}`, 'g')
      message = message.replace(regex, String(value))
    })

    return message
  }

  async sendWhatsAppMessage({ phone, templateName, variables }: WhatsAppMessage): Promise<WhatsAppResponse> {
    try {
      // Get template text
      const template = this.templates[templateName as keyof typeof this.templates]
      if (!template) {
        return {
          success: false,
          error: `Template ${templateName} no encontrado`
        }
      }

      // Add portal URL to variables
      const allVariables = {
        ...variables,
        portalUrl: process.env.PORTAL_URL || 'https://portal.tudominio.com'
      }

      // Replace variables in template
      const message = this.replaceVariables(template, allVariables)

      // Clean phone number (remove +, spaces, dashes)
      const cleanPhone = phone.replace(/[\s\-\+]/g, '')

      console.log(`📱 WhatsApp ${templateName} para ${cleanPhone}:`)
      console.log(`   ${message}`)

      if (!this.enabled) {
        console.log(`   ⚠️  WhatsApp SIMULADO - WHATSAPP_ENABLED=false`)
        return {
          success: true,
          messageId: `sim_${Date.now()}_${cleanPhone}`
        }
      }

      // Real WhatsApp API call (for Wati.io)
      const response = await axios.post(`${this.apiUrl}/sendTemplateMessage`, {
        whatsappNumber: cleanPhone,
        customParams: [
          {
            name: 'message',
            value: message
          }
        ]
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      })

      if (response.data && response.data.result) {
        return {
          success: true,
          messageId: response.data.id || `msg_${Date.now()}`
        }
      } else {
        return {
          success: false,
          error: response.data?.error || 'Error desconocido del API de WhatsApp'
        }
      }

    } catch (error) {
      console.error('Error enviando WhatsApp:', error)
      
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

  // Method to test template rendering
  renderTemplate(templateName: string, variables: Record<string, any>): string {
    const template = this.templates[templateName as keyof typeof this.templates]
    if (!template) {
      throw new Error(`Template ${templateName} no encontrado`)
    }

    const allVariables = {
      ...variables,
      portalUrl: process.env.PORTAL_URL || 'https://portal.tudominio.com'
    }

    return this.replaceVariables(template, allVariables)
  }

  // Get all available templates
  getAvailableTemplates(): string[] {
    return Object.keys(this.templates)
  }
}