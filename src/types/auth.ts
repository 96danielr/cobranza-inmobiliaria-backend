import { Request } from 'express'

export interface JWTPayload {
  clientId?: string
  adminId?: string
  tenantId: string
  role: 'CLIENT' | 'ADMIN' | 'COBROS'
  iat?: number
  exp?: number
}

export interface AuthenticatedRequest extends Request {
  user: JWTPayload
  tenantId: string
}

export interface ClientLoginRequest {
  cedula: string
  pin: string
}

export interface ClientChangePinRequest {
  currentPin: string
  newPin: string
}

export interface AdminLoginRequest {
  email: string
  password: string
}

export interface AdminRegisterRequest {
  email: string
  password: string
  fullName: string
  role: 'ADMIN' | 'COBROS'
}

export interface LoginResponse {
  success: boolean
  message: string
  token?: string
  user?: {
    id: string
    tenantId: string
    role: string
    fullName?: string
    cedula?: string
  }
}