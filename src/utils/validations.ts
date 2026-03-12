import { z } from 'zod'

export const clientLoginSchema = z.object({
  cedula: z.string().min(5, 'Cédula debe tener mínimo 5 caracteres').max(15, 'Cédula debe tener máximo 15 caracteres'),
  pin: z.string().regex(/^\d{4}$/, 'PIN debe ser exactamente 4 dígitos')
})

export const clientChangePinSchema = z.object({
  currentPin: z.string().regex(/^\d{4}$/, 'PIN actual debe ser exactamente 4 dígitos'),
  newPin: z.string().regex(/^\d{4}$/, 'PIN nuevo debe ser exactamente 4 dígitos')
})

export const adminLoginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password debe tener mínimo 6 caracteres')
})

export const adminRegisterSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password debe tener mínimo 6 caracteres'),
  fullName: z.string().min(2, 'Nombre completo debe tener mínimo 2 caracteres'),
  role: z.enum(['ADMIN', 'COBROS'], { 
    message: 'Rol debe ser ADMIN o COBROS'
  })
})

// Client schemas
export const createClientSchema = z.object({
  cedula: z.string().min(5, 'Cédula debe tener mínimo 5 caracteres').max(15, 'Cédula debe tener máximo 15 caracteres'),
  fullName: z.string().min(2, 'Nombre completo debe tener mínimo 2 caracteres'),
  phone: z.string().min(7, 'Teléfono debe tener mínimo 7 caracteres'),
  pin: z.string().regex(/^\d{4}$/, 'PIN debe ser exactamente 4 dígitos'),
  behaviorTag: z.enum(['DISPUESTO', 'INDECISO', 'EVASIVO']).optional()
})

export const updateClientSchema = z.object({
  cedula: z.string().min(5).max(15).optional(),
  fullName: z.string().min(2).optional(),
  phone: z.string().min(7).optional(),
  behaviorTag: z.enum(['DISPUESTO', 'INDECISO', 'EVASIVO']).optional()
})

// Project schemas
export const createProjectSchema = z.object({
  name: z.string().min(2, 'Nombre del proyecto debe tener mínimo 2 caracteres'),
  location: z.string().min(2, 'Ubicación debe tener mínimo 2 caracteres'),
  description: z.string().optional()
})

// Lot schemas
export const createLotSchema = z.object({
  projectId: z.string().min(1, 'ID del proyecto es requerido'),
  manzana: z.string().min(1, 'Manzana es requerida'),
  nomenclatura: z.string().min(1, 'Nomenclatura es requerida'),
  areaTotalM2: z.number().positive('Área debe ser un número positivo'),
  valorTotal: z.number().positive('Valor total debe ser un número positivo'),
  valorM2: z.number().positive('Valor por m² debe ser un número positivo'),
  status: z.enum(['DISPONIBLE', 'VENDIDO', 'RESERVADO']).optional()
})

export const updateLotSchema = z.object({
  manzana: z.string().min(1).optional(),
  nomenclatura: z.string().min(1).optional(),
  areaTotalM2: z.number().positive().optional(),
  valorTotal: z.number().positive().optional(),
  valorM2: z.number().positive().optional(),
  status: z.enum(['DISPONIBLE', 'VENDIDO', 'RESERVADO']).optional()
})

// Contract schemas
export const createContractSchema = z.object({
  clientId: z.string().min(1, 'ID del cliente es requerido'),
  lotId: z.string().min(1, 'ID del lote es requerido'),
  fechaContrato: z.string().refine((date) => !isNaN(Date.parse(date)), 'Fecha de contrato inválida'),
  valorTotal: z.number().positive('Valor total debe ser un número positivo'),
  valorCuota: z.number().positive('Valor de cuota debe ser un número positivo'),
  diaPago: z.number().min(1, 'Día de pago mínimo es 1').max(30, 'Día de pago máximo es 30'),
  totalCuotas: z.number().min(1, 'Total de cuotas debe ser mínimo 1'),
  fechaInicioCuotas: z.string().refine((date) => !isNaN(Date.parse(date)), 'Fecha de inicio de cuotas inválida')
})

export const updateContractSchema = z.object({
  valorCuota: z.number().positive().optional(),
  diaPago: z.number().min(1).max(30).optional(),
  status: z.enum(['ACTIVO', 'TERMINADO', 'JURIDICO']).optional()
})

// Payment schemas
export const reportPaymentSchema = z.object({
  contractId: z.string().min(1, 'ID del contrato es requerido'),
  cuotaNumber: z.number().int().positive('Número de cuota debe ser un entero positivo'),
  amount: z.number().positive('El monto debe ser un número positivo'),
  banco: z.string().min(2, 'Banco debe tener mínimo 2 caracteres'),
  fechaPago: z.string().refine((date) => !isNaN(Date.parse(date)), 'Fecha de pago inválida')
})

export const approvePaymentSchema = z.object({
  observacion: z.string().optional()
})

export const rejectPaymentSchema = z.object({
  observacion: z.string().min(5, 'La observación debe tener mínimo 5 caracteres')
})

// Reminder schemas
export const manualReminderSchema = z.object({
  contractId: z.string().min(1, 'ID del contrato es requerido'),
  notes: z.string().min(5, 'Las notas deben tener mínimo 5 caracteres'),
  result: z.string().min(3, 'El resultado debe tener mínimo 3 caracteres')
})

export const daptaCallbackSchema = z.object({
  contractId: z.string().min(1, 'ID del contrato es requerido'),
  status: z.enum(['ANSWERED', 'NO_ANSWER', 'COMMITTED', 'ESCALATED'], {
    message: 'Estado debe ser ANSWERED, NO_ANSWER, COMMITTED o ESCALATED'
  }),
  committedDate: z.string().optional().refine((date) => {
    if (!date) return true
    return !isNaN(Date.parse(date))
  }, 'Fecha de compromiso inválida'),
  notes: z.string().optional()
})

// Dashboard schemas
export const rankingMorosPageSchema = z.object({
  page: z.string().transform(val => Math.max(1, parseInt(val) || 1)),
  limit: z.string().transform(val => Math.min(100, Math.max(1, parseInt(val) || 10))),
  sortBy: z.enum(['diasMora', 'monto']).optional(),
  order: z.enum(['asc', 'desc']).optional()
})

export const recaudoMensualSchema = z.object({
  year: z.string().transform(val => {
    const year = parseInt(val)
    const currentYear = new Date().getFullYear()
    if (isNaN(year) || year < currentYear - 10 || year > currentYear + 1) {
      throw new Error(`Año inválido. Debe estar entre ${currentYear - 10} y ${currentYear + 1}`)
    }
    return year
  }).optional()
})

// Portal schemas
export const portalPaymentsSchema = z.object({
  page: z.string().transform(val => Math.max(1, parseInt(val) || 1)),
  limit: z.string().transform(val => Math.min(50, Math.max(1, parseInt(val) || 10)))
})

export const contractIdSchema = z.object({
  id: z.string().min(1, 'ID de contrato requerido')
})

export const paymentIdSchema = z.object({
  paymentId: z.string().min(1, 'ID de pago requerido')
})