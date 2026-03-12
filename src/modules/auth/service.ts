import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prisma from '../../config/database'
import {
  ClientLoginRequest,
  ClientChangePinRequest,
  AdminLoginRequest,
  AdminRegisterRequest,
  LoginResponse,
  JWTPayload
} from '../../types/auth'

export class AuthService {
  private generateToken(payload: JWTPayload): string {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET no configurado')
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '7d'
    
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn } as jwt.SignOptions)
  }

  async clientLogin({ cedula, pin }: ClientLoginRequest): Promise<LoginResponse> {
    try {
      const client = await prisma.client.findFirst({
        where: { cedula },
        include: { tenant: true }
      })

      if (!client) {
        return {
          success: false,
          message: 'Cédula o PIN incorrectos'
        }
      }

      const isPinValid = await bcrypt.compare(pin, client.pin)
      
      if (!isPinValid) {
        return {
          success: false,
          message: 'Cédula o PIN incorrectos'
        }
      }

      const token = this.generateToken({
        clientId: client.id,
        tenantId: client.tenantId,
        role: 'CLIENT'
      })

      return {
        success: true,
        message: 'Login exitoso',
        token,
        user: {
          id: client.id,
          tenantId: client.tenantId,
          role: 'CLIENT',
          fullName: client.fullName,
          cedula: client.cedula
        }
      }
    } catch (error) {
      console.error('Error en clientLogin:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async clientChangePin(clientId: string, { currentPin, newPin }: ClientChangePinRequest): Promise<LoginResponse> {
    try {
      const client = await prisma.client.findUnique({
        where: { id: clientId }
      })

      if (!client) {
        return {
          success: false,
          message: 'Cliente no encontrado'
        }
      }

      const isCurrentPinValid = await bcrypt.compare(currentPin, client.pin)
      
      if (!isCurrentPinValid) {
        return {
          success: false,
          message: 'PIN actual incorrecto'
        }
      }

      const hashedNewPin = await bcrypt.hash(newPin, 10)

      await prisma.client.update({
        where: { id: clientId },
        data: { pin: hashedNewPin }
      })

      return {
        success: true,
        message: 'PIN actualizado exitosamente'
      }
    } catch (error) {
      console.error('Error en clientChangePin:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async adminLogin({ email, password }: AdminLoginRequest): Promise<LoginResponse> {
    try {
      const admin = await prisma.adminUser.findFirst({
        where: { email },
        include: { tenant: true }
      })

      if (!admin) {
        return {
          success: false,
          message: 'Email o contraseña incorrectos'
        }
      }

      const isPasswordValid = await bcrypt.compare(password, admin.password)
      
      if (!isPasswordValid) {
        return {
          success: false,
          message: 'Email o contraseña incorrectos'
        }
      }

      const token = this.generateToken({
        adminId: admin.id,
        tenantId: admin.tenantId,
        role: admin.role as 'ADMIN' | 'COBROS'
      })

      return {
        success: true,
        message: 'Login exitoso',
        token,
        user: {
          id: admin.id,
          tenantId: admin.tenantId,
          role: admin.role,
          fullName: admin.fullName
        }
      }
    } catch (error) {
      console.error('Error en adminLogin:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async adminRegister(
    currentAdminTenantId: string,
    { email, password, fullName, role }: AdminRegisterRequest
  ): Promise<LoginResponse> {
    try {
      const existingAdmin = await prisma.adminUser.findFirst({
        where: {
          tenantId: currentAdminTenantId,
          email
        }
      })

      if (existingAdmin) {
        return {
          success: false,
          message: 'Ya existe un usuario con este email'
        }
      }

      const hashedPassword = await bcrypt.hash(password, 10)

      const newAdmin = await prisma.adminUser.create({
        data: {
          tenantId: currentAdminTenantId,
          email,
          password: hashedPassword,
          fullName,
          role
        },
        include: { tenant: true }
      })

      return {
        success: true,
        message: 'Usuario creado exitosamente',
        user: {
          id: newAdmin.id,
          tenantId: newAdmin.tenantId,
          role: newAdmin.role,
          fullName: newAdmin.fullName
        }
      }
    } catch (error) {
      console.error('Error en adminRegister:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }
}