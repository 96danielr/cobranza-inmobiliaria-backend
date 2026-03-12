import PDFDocument from 'pdfkit'
import fs from 'fs'
import path from 'path'
import dayjs from 'dayjs'
import prisma from '../../config/database'

export interface ReceiptData {
  payment: any
  contract: any
  client: any
  lot: any
  project: any
  tenant: any
  approvedBy: string
}

export class ReceiptService {
  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount)
  }

  private generateReceiptNumber(paymentId: string): string {
    const now = dayjs()
    const year = now.format('YYYY')
    const month = now.format('MM')
    const id = paymentId.slice(-6).toUpperCase()
    return `REC-${year}${month}-${id}`
  }

  async generateReceipt(paymentId: string, approvedBy: string): Promise<string> {
    try {
      // Obtener datos completos del pago
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: {
          contract: {
            include: {
              client: {
                include: {
                  tenant: true
                }
              },
              lot: {
                include: {
                  project: true
                }
              }
            }
          }
        }
      })

      if (!payment || payment.status !== 'APROBADO') {
        throw new Error('Pago no encontrado o no está aprobado')
      }

      const receiptData: ReceiptData = {
        payment,
        contract: payment.contract,
        client: payment.contract.client,
        lot: payment.contract.lot,
        project: payment.contract.lot.project,
        tenant: payment.contract.client.tenant,
        approvedBy
      }

      // Crear directorio de recibos si no existe
      const receiptsPath = path.join(process.cwd(), 'uploads', 'receipts')
      if (!fs.existsSync(receiptsPath)) {
        fs.mkdirSync(receiptsPath, { recursive: true })
      }

      // Generar nombre del archivo
      const receiptNumber = this.generateReceiptNumber(paymentId)
      const fileName = `${receiptNumber}.pdf`
      const filePath = path.join(receiptsPath, fileName)

      // Crear PDF
      await this.createPDF(receiptData, filePath)

      // Actualizar payment con la ruta del recibo
      await prisma.payment.update({
        where: { id: paymentId },
        data: {
          observacion: payment.observacion 
            ? `${payment.observacion} - Recibo: ${receiptNumber}`
            : `Recibo generado: ${receiptNumber}`
        }
      })

      return `/uploads/receipts/${fileName}`
    } catch (error) {
      console.error('Error generando recibo:', error)
      throw error
    }
  }

  private async createPDF(data: ReceiptData, filePath: string): Promise<void> {
    return new Promise(async (resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 })
        const stream = fs.createWriteStream(filePath)
        doc.pipe(stream)

        const receiptNumber = this.generateReceiptNumber(data.payment.id)
        const today = dayjs().format('DD/MM/YYYY')

        // Header
        doc.fontSize(20).font('Helvetica-Bold')
        doc.text(data.tenant.name.toUpperCase(), 50, 50)
        doc.fontSize(12).font('Helvetica')
        doc.text(`NIT: ${data.tenant.nit}`)
        doc.text(`${data.tenant.address}`)
        doc.text(`Tel: ${data.tenant.phone}`)

        // Título
        doc.moveDown(2)
        doc.fontSize(18).font('Helvetica-Bold')
        doc.text('RECIBO DE PAGO', 50, 150, { align: 'center' })
        
        doc.fontSize(12).font('Helvetica')
        doc.text(`No. ${receiptNumber}`, 50, 180, { align: 'center' })
        doc.text(`Fecha de emisión: ${today}`, 50, 200, { align: 'center' })

        // Línea separadora
        doc.moveTo(50, 230).lineTo(550, 230).stroke()

        // Información del cliente
        let yPosition = 250
        doc.fontSize(14).font('Helvetica-Bold')
        doc.text('DATOS DEL CLIENTE', 50, yPosition)
        
        yPosition += 25
        doc.fontSize(11).font('Helvetica')
        doc.text(`Nombre:`, 50, yPosition)
        doc.text(data.client.fullName, 120, yPosition)
        
        yPosition += 20
        doc.text(`Cédula:`, 50, yPosition)
        doc.text(data.client.cedula, 120, yPosition)

        yPosition += 20
        doc.text(`Teléfono:`, 50, yPosition)
        doc.text(data.client.phone || 'N/A', 120, yPosition)

        // Información del lote
        yPosition += 40
        doc.fontSize(14).font('Helvetica-Bold')
        doc.text('DATOS DEL LOTE', 50, yPosition)
        
        yPosition += 25
        doc.fontSize(11).font('Helvetica')
        doc.text(`Proyecto:`, 50, yPosition)
        doc.text(data.project.name, 120, yPosition)
        
        yPosition += 20
        doc.text(`Lote:`, 50, yPosition)
        doc.text(`${data.lot.manzana}-${data.lot.nomenclatura}`, 120, yPosition)

        yPosition += 20
        doc.text(`Área:`, 50, yPosition)
        doc.text(`${data.lot.areaTotalM2} m²`, 120, yPosition)

        // Calcular saldos
        const valorTotal = Number(data.contract.valorTotal)
        const pagosPrevios = await this.calculatePreviousPayments(data.contract.id, data.payment.id)
        const saldoAnterior = valorTotal - pagosPrevios
        const saldoDespues = saldoAnterior - Number(data.payment.amount)

        // Detalle del pago
        yPosition += 40
        doc.fontSize(14).font('Helvetica-Bold')
        doc.text('DETALLE DEL PAGO', 50, yPosition)

        yPosition += 25
        doc.fontSize(11).font('Helvetica')
        doc.text(`Cuota No.:`, 50, yPosition)
        doc.text(`${data.payment.cuotaNumber} de ${data.contract.totalCuotas}`, 120, yPosition)

        yPosition += 20
        doc.text(`Valor pagado:`, 50, yPosition)
        doc.fontSize(12).font('Helvetica-Bold')
        doc.text(this.formatCurrency(data.payment.amount), 120, yPosition)

        yPosition += 20
        doc.fontSize(11).font('Helvetica')
        doc.text(`Fecha de pago:`, 50, yPosition)
        doc.text(dayjs(data.payment.fechaPago).format('DD/MM/YYYY'), 120, yPosition)

        yPosition += 20
        doc.text(`Banco/Método:`, 50, yPosition)
        doc.text(data.payment.banco || 'N/A', 120, yPosition)

        // Saldos
        yPosition += 40
        doc.fontSize(14).font('Helvetica-Bold')
        doc.text('SALDOS', 50, yPosition)

        yPosition += 25
        doc.fontSize(11).font('Helvetica')
        doc.text(`Valor total del lote:`, 50, yPosition)
        doc.text(this.formatCurrency(valorTotal), 300, yPosition)

        yPosition += 20
        doc.text(`Saldo anterior:`, 50, yPosition)
        doc.text(this.formatCurrency(saldoAnterior), 300, yPosition)

        yPosition += 20
        doc.text(`Valor pagado:`, 50, yPosition)
        doc.text(`(${this.formatCurrency(data.payment.amount)})`, 300, yPosition)

        yPosition += 20
        doc.font('Helvetica-Bold')
        doc.text(`Saldo pendiente:`, 50, yPosition)
        doc.text(this.formatCurrency(saldoDespues), 300, yPosition)

        // Línea separadora
        yPosition += 40
        doc.moveTo(50, yPosition).lineTo(550, yPosition).stroke()

        // Firma y pie
        yPosition += 30
        doc.fontSize(10).font('Helvetica')
        doc.text(`Aprobado por: ${data.approvedBy}`, 50, yPosition)
        
        yPosition += 20
        doc.text(`Fecha de aprobación: ${today}`, 50, yPosition)

        yPosition += 40
        doc.fontSize(9).font('Helvetica-Oblique')
        doc.text('Este recibo es generado automáticamente y es válido sin firma', 50, yPosition, { 
          align: 'center',
          width: 500
        })

        doc.end()

        stream.on('finish', () => {
          resolve()
        })

        stream.on('error', (error) => {
          reject(error)
        })

      } catch (error) {
        reject(error)
      }
    })
  }

  private async calculatePreviousPayments(contractId: string, currentPaymentId: string): Promise<number> {
    const result = await prisma.payment.aggregate({
      where: {
        contractId,
        status: 'APROBADO',
        id: { not: currentPaymentId }
      },
      _sum: {
        amount: true
      }
    })

    return Number(result._sum.amount) || 0
  }
}