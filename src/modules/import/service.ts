import * as XLSX from 'xlsx'
import bcrypt from 'bcryptjs'
import prisma from '../../config/database'
import { BehaviorTag } from '@prisma/client'

export interface ImportResult {
  success: boolean
  message?: string
  summary: {
    totalRows: number
    firmadoRows: number
    clientsCreated: number
    clientsUpdated: number
    lotsCreated: number
    contractsCreated: number
    paymentsRegistered: number
    rowsSkipped: number
    rowsProcessed: number
  }
  errors: string[]
  warnings: string[]
}

export class ImportService {
  // Helper function to find status column for NEW_CONTRACTS mode
  private findStatusColumn(rows: any[][], sampleSize = 100): {column: number, validValues: string[], foundValue: string | null} {
    const possibleStatusColumns = [4, 5, 6, 7, 8, 9, 10] // Check multiple columns
    const validStatusValues = ['FIRMADO', 'ACTIVO', 'VENDIDO', 'PAGADO', 'COMPLETADO', 'FINALIZADO', 'SALDADO']
    
    for (const colIndex of possibleStatusColumns) {
      const values = new Set<string>()
      
      // Analyze sample rows
      rows.slice(0, sampleSize).forEach(row => {
        if (row[colIndex] && typeof row[colIndex] === 'string') {
          values.add(row[colIndex].toString().toUpperCase().trim())
        }
      })
      
      // Check if this column contains valid status values
      for (const validValue of validStatusValues) {
        if (values.has(validValue)) {
          console.log(`✅ FOUND STATUS COLUMN ${colIndex} with value "${validValue}"`)
          return {
            column: colIndex,
            validValues: Array.from(values),
            foundValue: validValue
          }
        }
      }
    }
    
    console.log(`❌ NO VALID STATUS COLUMN FOUND. Checking all unique values...`)
    
    // If no standard values found, show what we do have
    for (const colIndex of possibleStatusColumns) {
      const values = new Set<string>()
      rows.slice(0, sampleSize).forEach(row => {
        if (row[colIndex]) values.add(String(row[colIndex]).trim())
      })
      if (values.size > 0 && values.size < 20) { // Reasonable number of unique values
        console.log(`📍 Column ${colIndex} has values:`, Array.from(values))
      }
    }
    
    return {column: 5, validValues: [], foundValue: null} // Fallback to original
  }

  // Helper function to clean cédula - handles both float (17423977.0) and string ("1.122.116.234")
  private cleanCedula(val: any): string | null {
    if (val === null || val === undefined) return null
    
    let cleaned: string
    if (typeof val === 'number') {
      // Handle float like 17423977.0 → "17423977"
      cleaned = Math.floor(val).toString()
    } else {
      // Handle string like "1.122.116.234" → "1122116234"
      cleaned = val.toString().replace(/[.,\s-]/g, '')
    }
    
    cleaned = cleaned.trim()
    return cleaned === '' ? null : cleaned
  }

  // Helper function to clean phone - handles float (3138863959.0) → "3138863959"
  private cleanPhone(val: any): string | null {
    if (val === null || val === undefined) return null
    
    let cleaned: string
    if (typeof val === 'number') {
      // Handle float like 3138863959.0 → "3138863959"
      cleaned = Math.floor(val).toString()
    } else {
      cleaned = val.toString()
      // Si tiene guiones, tomar solo el primero
      if (cleaned.includes('-')) {
        cleaned = cleaned.split('-')[0]
      }
    }
    
    cleaned = cleaned.trim().replace(/\s/g, '')
    return cleaned === '' ? null : cleaned
  }

  // Helper function to clean numbers
  private cleanNumber(val: any): number | null {
    if (val === null || val === undefined) return null
    if (typeof val === 'number') return val
    
    if (typeof val === 'string') {
      if (val.trim() === 'N' || val.trim() === '') return null
      const cleaned = val.replace(/[^\d.]/g, '')
      const num = parseFloat(cleaned)
      return isNaN(num) ? null : num
    }
    
    return null
  }

  // Helper function to clean strings
  private cleanString(val: any): string | null {
    if (val === null || val === undefined) return null
    const cleaned = val.toString().trim()
    return cleaned === '' ? null : cleaned
  }

  // Helper function to clean dates
  private cleanDate(val: any): Date | null {
    if (val === null || val === undefined) return null
    
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? null : val
    }
    
    if (typeof val === 'number') {
      // Excel serial date
      const date = new Date((val - 25569) * 86400 * 1000)
      const year = date.getFullYear()
      if (year < 2020 || year > 2030) return null
      return date
    }
    
    if (typeof val === 'string') {
      const date = new Date(val)
      if (isNaN(date.getTime())) return null
      const year = date.getFullYear()
      if (year < 2020 || year > 2030) return null
      return date
    }
    
    return null
  }

  // Map behavior tag from Excel values
  private mapBehaviorTag(val: any): BehaviorTag {
    if (!val) return 'DISPUESTO'
    
    const str = val.toString().toLowerCase()
    if (str.includes('dispuesto a pagar')) return 'DISPUESTO'
    if (str.includes('indeciso') || str.includes('sin flujo')) return 'INDECISO'
    if (str.includes('evasivo') || str.includes('conflictivo')) return 'EVASIVO'
    
    return 'DISPUESTO'
  }

  // Generate random PIN
  private generateRandomPin(): string {
    return Math.floor(1000 + Math.random() * 9000).toString()
  }

  // Upsert client logic
  private async upsertClient(
    tenantId: string, 
    cedula: string, 
    fullName: string | null, 
    phone: string | null, 
    behaviorTag: BehaviorTag
  ): Promise<{ client: any, isNew: boolean }> {
    const existingClient = await prisma.client.findFirst({
      where: { tenantId, cedula }
    })

    if (existingClient) {
      const updateData: any = { behaviorTag }
      if (fullName) updateData.fullName = fullName
      if (phone) updateData.phone = phone

      const updatedClient = await prisma.client.update({
        where: { id: existingClient.id },
        data: updateData
      })
      
      return { client: updatedClient, isNew: false }
    } else {
      const pin = this.generateRandomPin()
      const hashedPin = await bcrypt.hash(pin, 10)

      const newClient = await prisma.client.create({
        data: {
          tenantId,
          cedula,
          fullName: fullName || '',
          phone: phone || '',
          pin: hashedPin,
          behaviorTag
        }
      })
      
      return { client: newClient, isNew: true }
    }
  }

  async importExcel(tenantId: string, fileBuffer: Buffer): Promise<ImportResult> {
    const errors: string[] = []
    const warnings: string[] = []
    
    let totalRows = 0
    let firmadoRows = 0
    let clientsCreated = 0
    let clientsUpdated = 0
    let lotsCreated = 0
    let contractsCreated = 0
    let paymentsRegistered = 0
    let rowsSkipped = 0
    let rowsProcessed = 0

    try {
      // Read Excel file and auto-detect sheet
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' })
      
      // Preferred sheet names (in order of preference)
      const preferredSheetNames = [
        "MATRIZ_COBRANZA_V2", // New template
        "MATRIZ DE ALICANTE ",  // Original with space
        "MATRIZ DE ALICANTE",   // Original without space
        "MATRIZ",
        "Hoja1",
        "Sheet1"
      ]
      
      let sheetName: string | null = null
      
      // Try to find a preferred sheet name
      for (const preferredName of preferredSheetNames) {
        if (workbook.SheetNames.includes(preferredName)) {
          sheetName = preferredName
          break
        }
      }
      
      // If no preferred sheet found, use the first available sheet
      if (!sheetName && workbook.SheetNames.length > 0) {
        sheetName = workbook.SheetNames[0]
        warnings.push(`Usando la primera hoja disponible: "${sheetName}"`)
      }
      
      if (!sheetName) {
        return {
          success: false,
          message: 'No se encontraron hojas válidas en el archivo Excel',
          summary: { totalRows: 0, firmadoRows: 0, clientsCreated: 0, clientsUpdated: 0, lotsCreated: 0, contractsCreated: 0, paymentsRegistered: 0, rowsSkipped: 0, rowsProcessed: 0 },
          errors: ['El archivo no contiene hojas válidas'],
          warnings: []
        }
      }

      console.log(`📊 Usando hoja: "${sheetName}" de las disponibles: ${workbook.SheetNames.join(', ')}`)
      
      // Add info about which sheet was used
      if (workbook.SheetNames.length > 1) {
        warnings.push(`Archivo contiene ${workbook.SheetNames.length} hojas. Usando: "${sheetName}"`)
      }
      
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null })

      if (jsonData.length < 2) {
        return {
          success: false,
          message: 'El archivo Excel está vacío o no tiene datos',
          summary: { totalRows: 0, firmadoRows: 0, clientsCreated: 0, clientsUpdated: 0, lotsCreated: 0, contractsCreated: 0, paymentsRegistered: 0, rowsSkipped: 0, rowsProcessed: 0 },
          errors: ['Archivo vacío'],
          warnings: []
        }
      }

      // Skip header row, get data rows
      const rows = jsonData.slice(1) as any[][]
      totalRows = rows.length

      // DEBUGGING: Log first few rows and headers to understand structure
      console.log(`🔍 DEBUGGING EXCEL STRUCTURE:`)
      console.log(`📊 Total rows found: ${totalRows}`)
      
      if (jsonData.length > 0) {
        console.log(`📋 HEADERS (row 0):`, jsonData[0])
        console.log(`📋 HEADERS length:`, Array.isArray(jsonData[0]) ? jsonData[0].length : 0)
      }
      
      if (rows.length > 0) {
        console.log(`🔍 FIRST DATA ROW (row 1):`, rows[0])
        console.log(`🔍 SAMPLE VALUES in potential status columns:`)
        console.log(`   Column 5 (index 5):`, rows[0]?.[5])
        console.log(`   Column 6 (index 6):`, rows[0]?.[6])
        console.log(`   Column 7 (index 7):`, rows[0]?.[7])
        console.log(`   Column 8 (index 8):`, rows[0]?.[8])
      }
      
      // Analyze what values appear in column 5 (current logic)
      const statusValues = new Set()
      rows.slice(0, 50).forEach(row => { // Check first 50 rows
        if (row[5]) statusValues.add(row[5])
      })
      console.log(`🎯 UNIQUE VALUES found in column 5:`, Array.from(statusValues))

      // DETECT EXCEL TYPE AND PROCESSING MODE
      function detectExcelType(headers: any[]): 'NEW_CONTRACTS' | 'EXISTING_CONTRACTS' {
        // Check if this is the new INFORME_MARBELLA format
        const marbellaHeaders = ['No.', 'ETAPA', 'NOMENCLATURA', 'LOTE', 'METROS 2', 'CEDULA', 'CLIENTE']
        const hasMarbellaHeaders = marbellaHeaders.every(header => 
          headers.some(h => h && h.toString().toLowerCase().includes(header.toLowerCase()))
        )
        
        if (hasMarbellaHeaders) {
          console.log(`🎯 DETECTED: EXISTING_CONTRACTS format (INFORME_MARBELLA)`)
          return 'EXISTING_CONTRACTS'
        }
        
        console.log(`🎯 DETECTED: NEW_CONTRACTS format (original)`)
        return 'NEW_CONTRACTS'
      }
      
      const excelType = detectExcelType(Array.isArray(jsonData[0]) ? jsonData[0] : [])
      
      if (excelType === 'EXISTING_CONTRACTS') {
        console.log(`📊 PROCESSING EXISTING CONTRACTS (INFORME_MARBELLA format)`)
        return await this.processExistingContracts(tenantId, rows, Array.isArray(jsonData[0]) ? jsonData[0] : [])
      }
      
      // Original logic for NEW_CONTRACTS
      const statusDetection = this.findStatusColumn(rows)
      const statusColumn = statusDetection.column
      const statusValue = statusDetection.foundValue || 'FIRMADO'
      
      console.log(`🎯 USING STATUS COLUMN: ${statusColumn}, LOOKING FOR VALUE: "${statusValue}"`)

      // Create or get project "Alicante"
      let project = await prisma.project.findFirst({
        where: { tenantId, name: 'Alicante' }
      })

      if (!project) {
        project = await prisma.project.create({
          data: {
            tenantId,
            name: 'Alicante',
            location: 'Acacías, Meta',
            description: 'Proyecto Alicante importado desde Excel'
          }
        })
      }

      // Process each row
      console.log(`📊 Procesando ${rows.length} filas del Excel`)
      
      for (let i = 0; i < rows.length; i++) {
        const rowNumber = i + 2 // +2 because row 1 is header and we start from row 2
        const row = rows[i]

        try {
          // Get status from auto-detected column
          const contratos = row[statusColumn]
          
          // Only process rows that match the detected status value
          if (!contratos || contratos.toString().trim().toUpperCase() !== statusValue.toUpperCase()) {
            continue
          }
          
          console.log(`✅ PROCESSING ROW ${rowNumber}: Found "${contratos}" in column ${statusColumn}`)
          
          firmadoRows++

          // Extract data from exact columns (0-based indexes)
          const reference = this.cleanString(row[0]) // Col 0: "Referencia" 
          const numeroRaw = row[1] // Col 1: "N°" (comes as float 1.0, 2.0)
          const manzana = this.cleanString(row[2]) // Col 2: "Nomenclatura" (MANZANA A-R)
          const areaTotalM2 = this.cleanNumber(row[3]) // Col 3: "AREA TOTAL"
          const fechaContrato = this.cleanDate(row[4]) // Col 4: "FECHA CONTRATO"
          const valorTotal = this.cleanNumber(row[8]) // Col 8: "VALOR TOTAL" 
          const valorM2 = this.cleanNumber(row[9]) // Col 9: "VALOR M2" 
          const cedulaRaw = row[11] // Col 11: "CEDULA" 
          const fullName = this.cleanString(row[12]) // Col 12: "NOMBRE" 
          const phoneRaw = row[13] // Col 13: "TELEFONO" 
          const fechaInicioCuotas = this.cleanDate(row[14]) // Col 14: "FECHA INICIO CUOTAS" 
          const valorCuota = this.cleanNumber(row[15]) // Col 15: "VALOR CUOTA" 
          const diaPagoRaw = row[16] // Col 16: "DIA DE PAGO" 
          const behaviorRaw = row[96] // Col 96: "Comportamiento Cliente"

          // Clean extracted data
          const cedula = this.cleanCedula(cedulaRaw)
          const phone = this.cleanPhone(phoneRaw)
          const behaviorTag = this.mapBehaviorTag(behaviorRaw)
          
          // Convert número from float to string and create lote ID
          const numero = numeroRaw ? Math.floor(Number(numeroRaw)).toString() : '1'
          const loteId = `${manzana || 'A'}-${numero}` // Lote = Manzana + Número (ej: "A-2")
          
          // Convert diaPago from float to int
          const diaPago = diaPagoRaw ? Math.floor(Number(diaPagoRaw)) : 5

          // Skip if no cédula
          if (!cedula) {
            errors.push(`Fila ${rowNumber}: Sin cédula, omitida`)
            rowsSkipped++
            continue
          }

          // Check for suspicious incremental cédulas (potential data error from Triavat)
          if (i > 0 && cedula && fullName) {
            const prevRow = rows[i - 1]
            const prevCedula = this.cleanCedula(prevRow?.[11])
            const prevName = this.cleanString(prevRow?.[12])
            
            if (prevCedula && prevName === fullName) {
              const currentNum = parseInt(cedula)
              const prevNum = parseInt(prevCedula)
              
              if (!isNaN(currentNum) && !isNaN(prevNum) && currentNum === prevNum + 1) {
                warnings.push(`Fila ${rowNumber}: Cédula incremental detectada para ${fullName}: ${prevCedula} → ${cedula} (posible error de Triavat)`)
              }
            }
          }

          // Calculate valorCuota if missing
          let finalValorCuota = valorCuota
          if (!finalValorCuota && valorTotal) {
            finalValorCuota = Math.round(valorTotal / 24)
            warnings.push(`Fila ${rowNumber}: Valor cuota calculado automáticamente: ${finalValorCuota}`)
          }

          // Use fechaContrato if fechaInicioCuotas is missing
          let finalFechaInicioCuotas = fechaInicioCuotas
          if (!finalFechaInicioCuotas) {
            if (fechaContrato) {
              finalFechaInicioCuotas = fechaContrato
              warnings.push(`Fila ${rowNumber}: Usando fecha contrato como fecha inicio cuotas`)
            } else {
              errors.push(`Fila ${rowNumber}: Sin fecha de inicio de cuotas ni fecha contrato, omitida`)
              rowsSkipped++
              continue
            }
          }

          // Default diaPago warning
          if (!diaPagoRaw || diaPagoRaw === null) {
            warnings.push(`Fila ${rowNumber}: Día de pago establecido por defecto: 5`)
          }

          // Calculate totalCuotas
          let totalCuotas = 24 // default
          if (valorTotal && finalValorCuota && finalValorCuota > 0) {
            const calculated = Math.ceil(valorTotal / finalValorCuota)
            if (!isNaN(calculated) && isFinite(calculated)) {
              totalCuotas = calculated
            }
          }

          // Upsert client
          const { client, isNew } = await this.upsertClient(tenantId, cedula, fullName, phone, behaviorTag)
          if (isNew) {
            clientsCreated++
          } else {
            clientsUpdated++
          }

          // Create lot (each row is a unique lot)
          const lot = await prisma.lot.create({
            data: {
              projectId: project.id,
              manzana: manzana || 'A',
              nomenclatura: numero, // Número del lote
              areaTotalM2: areaTotalM2 || 0,
              valorTotal: valorTotal || 0,
              valorM2: valorM2 || 0,
              status: 'VENDIDO'
            }
          })
          lotsCreated++

          // Create contract
          const contract = await prisma.contract.create({
            data: {
              clientId: client.id,
              lotId: lot.id,
              fechaContrato: fechaContrato || new Date(),
              valorTotal: valorTotal || 0,
              valorCuota: finalValorCuota || 0,
              diaPago,
              totalCuotas,
              fechaInicioCuotas: finalFechaInicioCuotas,
              status: 'ACTIVO'
            }
          })
          contractsCreated++

          // Register cuotas iniciales payments - CORRECTED COLUMNS (cols 20, 22, 24)
          const cuotaInicial1 = this.cleanNumber(row[20]) // Col 20: "CUOTA INICIAL 1"
          const metodoPago1 = this.cleanString(row[21]) // Col 21: "METODO DE PAGO CI1" 
          const cuotaInicial2 = this.cleanNumber(row[22]) // Col 22: "CUOTA INICIAL 2"
          const metodoPago2 = this.cleanString(row[23]) // Col 23: "METODO DE PAGO CI2"
          const cuotaInicial3 = this.cleanNumber(row[24]) // Col 24: "CUOTA INICIAL 3"
          const metodoPago3 = this.cleanString(row[25]) // Col 25: "CUOTA INICIAL CONSOLIDADA" (use as método)

          // Create initial payment records
          if (cuotaInicial1 && cuotaInicial1 > 0) {
            await prisma.payment.create({
              data: {
                contractId: contract.id,
                cuotaNumber: 0,
                amount: cuotaInicial1,
                fechaPago: fechaContrato || new Date(),
                status: 'APROBADO',
                banco: metodoPago1 || 'N/A',
                observacion: 'Cuota inicial 1 - Importado desde Excel'
              }
            })
            paymentsRegistered++
          }

          if (cuotaInicial2 && cuotaInicial2 > 0) {
            await prisma.payment.create({
              data: {
                contractId: contract.id,
                cuotaNumber: 0,
                amount: cuotaInicial2,
                fechaPago: fechaContrato || new Date(),
                status: 'APROBADO',
                banco: metodoPago2 || 'N/A',
                observacion: 'Cuota inicial 2 - Importado desde Excel'
              }
            })
            paymentsRegistered++
          }

          if (cuotaInicial3 && cuotaInicial3 > 0) {
            await prisma.payment.create({
              data: {
                contractId: contract.id,
                cuotaNumber: 0,
                amount: cuotaInicial3,
                fechaPago: fechaContrato || new Date(),
                status: 'APROBADO',
                banco: metodoPago3 || 'N/A',
                observacion: 'Cuota inicial 3 - Importado desde Excel'
              }
            })
            paymentsRegistered++
          }

          // Register regular payments (cuotas #1 to #30) - CORRECTED PATTERN
          for (let cuotaNum = 1; cuotaNum <= 30; cuotaNum++) {
            let cuotaColIndex: number
            let metodoColIndex: number

            if (cuotaNum <= 29) {
              // CORRECTED Pattern: cuota N starts at col 27 + (N-1)*2, método at col 28 + (N-1)*2
              cuotaColIndex = 27 + (cuotaNum - 1) * 2
              metodoColIndex = 28 + (cuotaNum - 1) * 2
            } else {
              // Cuota #30 is special case: col 85 (not 86, that's RECAUDADO)
              cuotaColIndex = 85 // Col 85: "CUOTA #30"
              metodoColIndex = -1 // No método for cuota #30
            }

            const cuotaValue = this.cleanNumber(row[cuotaColIndex])
            const metodoValue = metodoColIndex >= 0 ? this.cleanString(row[metodoColIndex]) : 'N/A'

            // Only create payment if value > 0 and is valid number
            if (cuotaValue && cuotaValue > 0) {
              // Estimate payment date
              const estimatedPaymentDate = new Date(finalFechaInicioCuotas)
              estimatedPaymentDate.setDate(estimatedPaymentDate.getDate() + (cuotaNum * 30))

              await prisma.payment.create({
                data: {
                  contractId: contract.id,
                  cuotaNumber: cuotaNum,
                  amount: cuotaValue,
                  fechaPago: estimatedPaymentDate,
                  status: 'APROBADO',
                  banco: metodoValue || 'N/A',
                  observacion: `Cuota #${cuotaNum} - Importado desde Excel`
                }
              })
              paymentsRegistered++
            }
          }

          rowsProcessed++

        } catch (error) {
          const errorMessage = `Fila ${rowNumber}: ${error instanceof Error ? error.message : 'Error desconocido'}`
          errors.push(errorMessage)
          rowsSkipped++
        }
      }

      // Final summary log
      console.log(`\n📊 RESUMEN DE IMPORTACIÓN:`)
      console.log(`📄 Total filas en Excel: ${totalRows}`)
      console.log(`🎯 Columna de estado usada: ${statusColumn} (buscando "${statusValue}")`)
      console.log(`✅ Filas con estado válido encontradas: ${firmadoRows}`)  
      console.log(`👥 Clientes creados: ${clientsCreated}`)
      console.log(`🔄 Clientes actualizados: ${clientsUpdated}`)
      console.log(`🏠 Lotes creados: ${lotsCreated}`)
      console.log(`📋 Contratos creados: ${contractsCreated}`)
      console.log(`💰 Pagos registrados: ${paymentsRegistered}`)
      console.log(`⚠️ Filas omitidas: ${rowsSkipped}`)
      console.log(`✅ Filas procesadas: ${rowsProcessed}`)
      
      if (firmadoRows === 0) {
        console.log(`\n🚨 WARNING: No se procesaron registros. Posibles causas:`)
        console.log(`   - No hay registros con estado "${statusValue}" en columna ${statusColumn}`)
        console.log(`   - La estructura del Excel es diferente a la esperada`)
        console.log(`   - Verificar los valores únicos mostrados arriba`)
        warnings.push(`No se encontraron registros con estado "${statusValue}" para procesar`)
      }
      
      return {
        success: true,
        message: 'Importación completada',
        summary: {
          totalRows,
          firmadoRows,
          clientsCreated,
          clientsUpdated,
          lotsCreated,
          contractsCreated,
          paymentsRegistered,
          rowsSkipped,
          rowsProcessed
        },
        errors,
        warnings
      }

    } catch (error) {
      return {
        success: false,
        message: `Error procesando archivo: ${error instanceof Error ? error.message : 'Error desconocido'}`,
        summary: { totalRows: 0, firmadoRows: 0, clientsCreated: 0, clientsUpdated: 0, lotsCreated: 0, contractsCreated: 0, paymentsRegistered: 0, rowsSkipped: 0, rowsProcessed: 0 },
        errors: [error instanceof Error ? error.message : 'Error desconocido'],
        warnings: []
      }
    }
  }

  // NEW METHOD: Process INFORME_MARBELLA Excel format (existing contracts with payment history)
  async processExistingContracts(tenantId: string, rows: any[][], headers: any[]): Promise<ImportResult> {
    const errors: string[] = []
    const warnings: string[] = []
    
    let totalRows = rows.length
    let clientsCreated = 0
    let clientsUpdated = 0
    let lotsCreated = 0
    let contractsCreated = 0
    let paymentsRegistered = 0
    let rowsSkipped = 0
    let rowsProcessed = 0

    try {
      // Column mapping for INFORME_MARBELLA format based on actual headers
      const columnMap = {
        numero: 0,           // No.
        etapa: 1,           // ETAPA 
        nomenclatura: 2,     // NOMENCLATURA
        lote: 3,            // LOTE
        metros2: 4,         // METROS 2
        cedula: 5,          // CEDULA
        cliente: 6,         // CLIENTE
        // CUOTA 1-24 start from column 25 according to headers array
        cuota1: 25,   // 'CUOTA 1'
        cuota2: 26,   // 'CUOTA 2' 
        cuota3: 27,   // 'CUOTA 3'
        cuota4: 28,   // 'CUOTA 4'
        cuota5: 29,   // 'CUOTA 5'
        cuota6: 30,   // 'CUOTA 6'
        cuota7: 31,   // 'CUOTA 7'
        cuota8: 32,   // 'CUOTA 8'
        cuota9: 33,   // 'CUOTA 9'
        cuota10: 34,  // 'CUOTA 10'
        cuota11: 35,  // 'CUOTA 11'
        cuota12: 36,  // 'CUOTA 12'
        cuota13: 37,  // 'CUOTA 13'
        cuota14: 38,  // 'CUOTA 14'
        cuota15: 39,  // 'CUOTA 15'
        cuota16: 40,  // 'CUOTA 16'
        cuota17: 41,  // 'CUOTA 17'
        cuota18: 42,  // 'CUOTA 18'
        cuota19: 43,  // 'CUOTA 19'
        cuota20: 44,  // 'CUOTA 20'
        cuota21: 45,  // 'CUOTA 21'
        cuota22: 46,  // 'CUOTA 22'
        cuota23: 47,  // 'CUOTA 23'
        cuota24: 48   // 'CUOTA 24'
      }

      console.log(`📊 PROCESSING ${totalRows} EXISTING CONTRACTS (INFORME_MARBELLA format)`)
      console.log(`📋 Column mapping established for payment history processing`)
      
      // Debug: Show first few rows to understand data structure
      console.log(`🔍 DEBUGGING FIRST ROWS:`)
      for (let i = 0; i < Math.min(3, rows.length); i++) {
        const row = rows[i]
        console.log(`Row ${i + 2}: cedula=${row[5]}, cliente=${row[6]}, nomenclatura=${row[2]}, lote=${row[3]}`)
      }

      // Create or get project "Marbella" 
      let project = await prisma.project.findFirst({
        where: { tenantId, name: 'Marbella' }
      })

      if (!project) {
        project = await prisma.project.create({
          data: {
            tenantId,
            name: 'Marbella',
            location: 'Marbella, España', 
            description: 'Proyecto Marbella importado desde INFORME_MARBELLA Excel'
          }
        })
      }

      // Process each row
      for (let i = 0; i < rows.length; i++) {
        const rowNumber = i + 2
        const row = rows[i]

        try {
          // Extract data using column mapping
          const numero = this.cleanString(row[columnMap.numero])
          const etapa = this.cleanString(row[columnMap.etapa])
          const nomenclatura = this.cleanString(row[columnMap.nomenclatura])
          const loteRaw = this.cleanString(row[columnMap.lote])
          const metros2 = this.cleanNumber(row[columnMap.metros2])
          const cedulaRaw = row[columnMap.cedula]
          const clienteRaw = this.cleanString(row[columnMap.cliente])

          // Clean and validate data
          const cedula = this.cleanCedula(cedulaRaw)
          const fullName = clienteRaw
          const loteId = `${nomenclatura}-${loteRaw}` // e.g., "A-1"

          // Skip if no essential data
          if (!cedula || !fullName || !loteId) {
            errors.push(`Fila ${rowNumber}: Datos esenciales faltantes (cedula: ${cedula}, cliente: ${fullName}, lote: ${loteId})`)
            rowsSkipped++
            continue
          }

          console.log(`🔍 PROCESSING ROW ${rowNumber}: Cliente ${fullName} (${cedula}) - Lote ${loteId}`)

          // Create or update client
          const { client, isNew: clientIsNew } = await this.upsertClient(
            tenantId,
            cedula,
            fullName,
            '', // No phone data in this format
            'DISPUESTO' // Default behavior
          )

          if (clientIsNew) clientsCreated++
          else clientsUpdated++

          // Create or get lot
          let lot = await prisma.lot.findFirst({
            where: {
              projectId: project.id,
              nomenclatura: loteId
            }
          })

          if (!lot) {
            lot = await prisma.lot.create({
              data: {
                projectId: project.id,
                manzana: nomenclatura || 'A',
                nomenclatura: loteId,
                areaTotalM2: metros2 || 0,
                valorTotal: 0,
                valorM2: 0,
                status: 'VENDIDO'
              }
            })
            lotsCreated++
          }

          // Create or update contract
          let contract = await prisma.contract.findFirst({
            where: {
              clientId: client.id,
              lotId: lot.id
            }
          })

          if (!contract) {
            contract = await prisma.contract.create({
              data: {
                clientId: client.id,
                lotId: lot.id,
                valorTotal: 0, // Will be calculated from payments
                valorCuota: 0, // Will be calculated from payments
                fechaContrato: new Date(), // Default to today
                fechaInicioCuotas: new Date(), // Default to today
                diaPago: 5, // Default
                totalCuotas: 24, // 24 installments
                status: 'ACTIVO'
              }
            })
            contractsCreated++
          }

          // Process payment history (CUOTA 1-24)
          let totalPaid = 0
          let cuotaAmount = 0
          
          for (let cuotaNum = 1; cuotaNum <= 24; cuotaNum++) {
            const cuotaColumnKey = `cuota${cuotaNum}` as keyof typeof columnMap
            const columnIndex = columnMap[cuotaColumnKey]
            const cuotaValue = this.cleanNumber(row[columnIndex])
            
            if (cuotaValue && cuotaValue > 0) {
              // Create payment record
              const paymentDate = new Date()
              paymentDate.setMonth(paymentDate.getMonth() + (cuotaNum - 1)) // Stagger payments by month

              const existingPayment = await prisma.payment.findFirst({
                where: {
                  contractId: contract.id,
                  cuotaNumber: cuotaNum
                }
              })

              if (!existingPayment) {
                await prisma.payment.create({
                  data: {
                    contractId: contract.id,
                    cuotaNumber: cuotaNum,
                    amount: cuotaValue,
                    fechaPago: paymentDate, // Mark as paid
                    status: 'APROBADO'
                  }
                })
                paymentsRegistered++
              }

              totalPaid += cuotaValue
              if (cuotaAmount === 0) cuotaAmount = cuotaValue // Use first payment as cuota amount
            }
          }

          // Update contract with calculated values
          if (totalPaid > 0 || cuotaAmount > 0) {
            await prisma.contract.update({
              where: { id: contract.id },
              data: {
                valorTotal: totalPaid > 0 ? totalPaid : undefined,
                valorCuota: cuotaAmount > 0 ? cuotaAmount : undefined
              }
            })
          }

          rowsProcessed++

        } catch (error) {
          const errorMessage = `Fila ${rowNumber}: ${error instanceof Error ? error.message : 'Error desconocido'}`
          errors.push(errorMessage)
          rowsSkipped++
          console.error(`❌ Error processing row ${rowNumber}:`, errorMessage)
        }
      }

      // Final summary
      console.log(`\n📊 RESUMEN DE IMPORTACIÓN CONTRATOS EXISTENTES:`)
      console.log(`📄 Total filas procesadas: ${rowsProcessed}/${totalRows}`)
      console.log(`👥 Clientes creados: ${clientsCreated}`)
      console.log(`🔄 Clientes actualizados: ${clientsUpdated}`) 
      console.log(`🏠 Lotes creados: ${lotsCreated}`)
      console.log(`📋 Contratos creados: ${contractsCreated}`)
      console.log(`💰 Pagos registrados: ${paymentsRegistered}`)
      console.log(`⚠️ Filas omitidas: ${rowsSkipped}`)

      return {
        success: true,
        message: 'Importación de contratos existentes completada',
        summary: {
          totalRows,
          firmadoRows: rowsProcessed, // Use processed rows as "firmado"
          clientsCreated,
          clientsUpdated,
          lotsCreated,
          contractsCreated,
          paymentsRegistered,
          rowsSkipped,
          rowsProcessed
        },
        errors,
        warnings
      }

    } catch (error) {
      console.error(`❌ Error in processExistingContracts:`, error)
      return {
        success: false,
        message: `Error procesando contratos existentes: ${error instanceof Error ? error.message : 'Error desconocido'}`,
        summary: { totalRows: 0, firmadoRows: 0, clientsCreated: 0, clientsUpdated: 0, lotsCreated: 0, contractsCreated: 0, paymentsRegistered: 0, rowsSkipped: 0, rowsProcessed: 0 },
        errors: [error instanceof Error ? error.message : 'Error desconocido'],
        warnings: []
      }
    }
  }
}