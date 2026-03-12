import bcrypt from 'bcryptjs'
import prisma from '../../config/database'
import { BehaviorTag } from '@prisma/client'

export interface CreateClientRequest {
  cedula: string
  fullName: string
  phone: string
  pin: string
  behaviorTag?: BehaviorTag
}

export interface UpdateClientRequest {
  cedula?: string
  fullName?: string
  phone?: string
  behaviorTag?: BehaviorTag
}

export interface ClientListQuery {
  page?: number
  limit?: number
  search?: string
}

export class ClientService {
  async getClients(tenantId: string, query: ClientListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        tenantId
      }

      if (query.search) {
        where.OR = [
          { fullName: { contains: query.search, mode: 'insensitive' } },
          { cedula: { contains: query.search } }
        ]
      }

      const [clients, total] = await Promise.all([
        prisma.client.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            cedula: true,
            fullName: true,
            phone: true,
            behaviorTag: true,
            createdAt: true,
            _count: {
              select: {
                contracts: true
              }
            }
          }
        }),
        prisma.client.count({ where })
      ])

      return {
        success: true,
        data: {
          clients,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getClients:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getClientById(tenantId: string, clientId: string) {
    try {
      const client = await prisma.client.findFirst({
        where: {
          id: clientId,
          tenantId
        },
        include: {
          contracts: {
            include: {
              lot: {
                include: {
                  project: true
                }
              },
              payments: {
                orderBy: { cuotaNumber: 'asc' }
              },
              _count: {
                select: {
                  payments: true
                }
              }
            }
          }
        }
      })

      if (!client) {
        return {
          success: false,
          message: 'Cliente no encontrado'
        }
      }

      return {
        success: true,
        data: client
      }
    } catch (error) {
      console.error('Error en getClientById:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async createClient(tenantId: string, data: CreateClientRequest) {
    try {
      // Verificar si ya existe un cliente con esa cédula en el tenant
      const existingClient = await prisma.client.findFirst({
        where: {
          tenantId,
          cedula: data.cedula
        }
      })

      if (existingClient) {
        return {
          success: false,
          message: 'Ya existe un cliente con esta cédula'
        }
      }

      const hashedPin = await bcrypt.hash(data.pin, 10)

      const client = await prisma.client.create({
        data: {
          tenantId,
          cedula: data.cedula,
          fullName: data.fullName,
          phone: data.phone,
          pin: hashedPin,
          behaviorTag: data.behaviorTag || 'DISPUESTO'
        }
      })

      return {
        success: true,
        message: 'Cliente creado exitosamente',
        data: {
          id: client.id,
          cedula: client.cedula,
          fullName: client.fullName,
          phone: client.phone,
          behaviorTag: client.behaviorTag
        }
      }
    } catch (error) {
      console.error('Error en createClient:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async updateClient(tenantId: string, clientId: string, data: UpdateClientRequest) {
    try {
      const existingClient = await prisma.client.findFirst({
        where: {
          id: clientId,
          tenantId
        }
      })

      if (!existingClient) {
        return {
          success: false,
          message: 'Cliente no encontrado'
        }
      }

      // Si se está actualizando la cédula, verificar que no exista otra
      if (data.cedula && data.cedula !== existingClient.cedula) {
        const duplicateClient = await prisma.client.findFirst({
          where: {
            tenantId,
            cedula: data.cedula,
            id: { not: clientId }
          }
        })

        if (duplicateClient) {
          return {
            success: false,
            message: 'Ya existe un cliente con esta cédula'
          }
        }
      }

      const client = await prisma.client.update({
        where: { id: clientId },
        data: {
          ...(data.cedula && { cedula: data.cedula }),
          ...(data.fullName && { fullName: data.fullName }),
          ...(data.phone !== undefined && { phone: data.phone }),
          ...(data.behaviorTag && { behaviorTag: data.behaviorTag })
        }
      })

      return {
        success: true,
        message: 'Cliente actualizado exitosamente',
        data: {
          id: client.id,
          cedula: client.cedula,
          fullName: client.fullName,
          phone: client.phone,
          behaviorTag: client.behaviorTag
        }
      }
    } catch (error) {
      console.error('Error en updateClient:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async deleteClient(tenantId: string, clientId: string) {
    try {
      const client = await prisma.client.findFirst({
        where: {
          id: clientId,
          tenantId
        },
        include: {
          contracts: true
        }
      })

      if (!client) {
        return {
          success: false,
          message: 'Cliente no encontrado'
        }
      }

      if (client.contracts.length > 0) {
        return {
          success: false,
          message: 'No se puede eliminar un cliente con contratos asociados'
        }
      }

      await prisma.client.delete({
        where: { id: clientId }
      })

      return {
        success: true,
        message: 'Cliente eliminado exitosamente'
      }
    } catch (error) {
      console.error('Error en deleteClient:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }
}