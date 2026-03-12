import prisma from '../../config/database'
import { LotStatus } from '@prisma/client'

export interface CreateProjectRequest {
  name: string
  location: string
  description?: string
}

export interface CreateLotRequest {
  projectId: string
  manzana: string
  nomenclatura: string
  areaTotalM2: number
  valorTotal: number
  valorM2: number
  status?: LotStatus
}

export interface UpdateLotRequest {
  manzana?: string
  nomenclatura?: string
  areaTotalM2?: number
  valorTotal?: number
  valorM2?: number
  status?: LotStatus
}

export interface LotListQuery {
  projectId?: string
  status?: LotStatus
  page?: number
  limit?: number
}

export class LotService {
  async getProjects(tenantId: string) {
    try {
      const projects = await prisma.project.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              lots: true
            }
          }
        }
      })

      return {
        success: true,
        data: projects
      }
    } catch (error) {
      console.error('Error en getProjects:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async createProject(tenantId: string, data: CreateProjectRequest) {
    try {
      const project = await prisma.project.create({
        data: {
          tenantId,
          name: data.name,
          location: data.location,
          description: data.description
        }
      })

      return {
        success: true,
        message: 'Proyecto creado exitosamente',
        data: project
      }
    } catch (error) {
      console.error('Error en createProject:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getLots(tenantId: string, query: LotListQuery) {
    try {
      const page = Math.max(1, query.page || 1)
      const limit = Math.min(100, Math.max(1, query.limit || 10))
      const skip = (page - 1) * limit

      const where: any = {
        project: {
          tenantId
        }
      }

      if (query.projectId) {
        where.projectId = query.projectId
      }

      if (query.status) {
        where.status = query.status
      }

      const [lots, total] = await Promise.all([
        prisma.lot.findMany({
          where,
          skip,
          take: limit,
          orderBy: [
            { manzana: 'asc' },
            { nomenclatura: 'asc' }
          ],
          include: {
            project: {
              select: {
                id: true,
                name: true,
                location: true
              }
            },
            contracts: {
              select: {
                id: true,
                status: true,
                client: {
                  select: {
                    fullName: true,
                    cedula: true
                  }
                }
              }
            }
          }
        }),
        prisma.lot.count({ where })
      ])

      return {
        success: true,
        data: {
          lots,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('Error en getLots:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async getLotById(tenantId: string, lotId: string) {
    try {
      const lot = await prisma.lot.findFirst({
        where: {
          id: lotId,
          project: {
            tenantId
          }
        },
        include: {
          project: true,
          contracts: {
            include: {
              client: true,
              payments: {
                orderBy: { cuotaNumber: 'asc' }
              }
            }
          }
        }
      })

      if (!lot) {
        return {
          success: false,
          message: 'Lote no encontrado'
        }
      }

      return {
        success: true,
        data: lot
      }
    } catch (error) {
      console.error('Error en getLotById:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async createLot(tenantId: string, data: CreateLotRequest) {
    try {
      // Verificar que el proyecto pertenece al tenant
      const project = await prisma.project.findFirst({
        where: {
          id: data.projectId,
          tenantId
        }
      })

      if (!project) {
        return {
          success: false,
          message: 'Proyecto no encontrado'
        }
      }

      // Verificar que no exista un lote con la misma nomenclatura en el proyecto
      const existingLot = await prisma.lot.findFirst({
        where: {
          projectId: data.projectId,
          nomenclatura: data.nomenclatura
        }
      })

      if (existingLot) {
        return {
          success: false,
          message: 'Ya existe un lote con esta nomenclatura en el proyecto'
        }
      }

      const lot = await prisma.lot.create({
        data: {
          projectId: data.projectId,
          manzana: data.manzana,
          nomenclatura: data.nomenclatura,
          areaTotalM2: data.areaTotalM2,
          valorTotal: data.valorTotal,
          valorM2: data.valorM2,
          status: data.status || 'DISPONIBLE'
        },
        include: {
          project: {
            select: {
              name: true,
              location: true
            }
          }
        }
      })

      return {
        success: true,
        message: 'Lote creado exitosamente',
        data: lot
      }
    } catch (error) {
      console.error('Error en createLot:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async updateLot(tenantId: string, lotId: string, data: UpdateLotRequest) {
    try {
      const existingLot = await prisma.lot.findFirst({
        where: {
          id: lotId,
          project: {
            tenantId
          }
        }
      })

      if (!existingLot) {
        return {
          success: false,
          message: 'Lote no encontrado'
        }
      }

      // Si se está actualizando la nomenclatura, verificar que no exista otra
      if (data.nomenclatura && data.nomenclatura !== existingLot.nomenclatura) {
        const duplicateLot = await prisma.lot.findFirst({
          where: {
            projectId: existingLot.projectId,
            nomenclatura: data.nomenclatura,
            id: { not: lotId }
          }
        })

        if (duplicateLot) {
          return {
            success: false,
            message: 'Ya existe un lote con esta nomenclatura en el proyecto'
          }
        }
      }

      const lot = await prisma.lot.update({
        where: { id: lotId },
        data: {
          ...(data.manzana && { manzana: data.manzana }),
          ...(data.nomenclatura && { nomenclatura: data.nomenclatura }),
          ...(data.areaTotalM2 !== undefined && { areaTotalM2: data.areaTotalM2 }),
          ...(data.valorTotal !== undefined && { valorTotal: data.valorTotal }),
          ...(data.valorM2 !== undefined && { valorM2: data.valorM2 }),
          ...(data.status && { status: data.status })
        },
        include: {
          project: {
            select: {
              name: true,
              location: true
            }
          }
        }
      })

      return {
        success: true,
        message: 'Lote actualizado exitosamente',
        data: lot
      }
    } catch (error) {
      console.error('Error en updateLot:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }

  async deleteLot(tenantId: string, lotId: string) {
    try {
      const lot = await prisma.lot.findFirst({
        where: {
          id: lotId,
          project: {
            tenantId
          }
        },
        include: {
          contracts: true
        }
      })

      if (!lot) {
        return {
          success: false,
          message: 'Lote no encontrado'
        }
      }

      if (lot.status !== 'DISPONIBLE') {
        return {
          success: false,
          message: 'Solo se pueden eliminar lotes con status DISPONIBLE'
        }
      }

      if (lot.contracts.length > 0) {
        return {
          success: false,
          message: 'No se puede eliminar un lote con contratos asociados'
        }
      }

      await prisma.lot.delete({
        where: { id: lotId }
      })

      return {
        success: true,
        message: 'Lote eliminado exitosamente'
      }
    } catch (error) {
      console.error('Error en deleteLot:', error)
      return {
        success: false,
        message: 'Error interno del servidor'
      }
    }
  }
}