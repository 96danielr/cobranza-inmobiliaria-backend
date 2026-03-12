interface RouteInfo {
  method: string
  path: string
  description: string
  authRequired: boolean
  roles?: string[]
}

interface ApiDocumentation {
  [module: string]: RouteInfo[]
}

export class DocsService {
  
  getApiDocumentation(): ApiDocumentation {
    return {
      auth: [
        {
          method: 'POST',
          path: '/api/auth/client/login',
          description: 'Login de cliente con cédula y PIN',
          authRequired: false
        },
        {
          method: 'POST',
          path: '/api/auth/client/change-pin',
          description: 'Cambiar PIN del cliente',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'POST',
          path: '/api/auth/admin/login',
          description: 'Login de administrador con email y password',
          authRequired: false
        },
        {
          method: 'POST',
          path: '/api/auth/admin/register',
          description: 'Registrar nuevo administrador',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'GET',
          path: '/api/auth/verify',
          description: 'Verificar token JWT válido',
          authRequired: true
        }
      ],
      clients: [
        {
          method: 'GET',
          path: '/api/clients',
          description: 'Listar clientes con paginación y búsqueda',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/clients/:id',
          description: 'Obtener cliente por ID',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/clients',
          description: 'Crear nuevo cliente',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'PUT',
          path: '/api/clients/:id',
          description: 'Actualizar cliente existente',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'DELETE',
          path: '/api/clients/:id',
          description: 'Eliminar cliente',
          authRequired: true,
          roles: ['ADMIN']
        }
      ],
      lots: [
        {
          method: 'GET',
          path: '/api/lots',
          description: 'Listar lotes con paginación y filtros',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/lots/:id',
          description: 'Obtener lote por ID',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/lots',
          description: 'Crear nuevo lote',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'PUT',
          path: '/api/lots/:id',
          description: 'Actualizar lote existente',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'DELETE',
          path: '/api/lots/:id',
          description: 'Eliminar lote',
          authRequired: true,
          roles: ['ADMIN']
        }
      ],
      projects: [
        {
          method: 'GET',
          path: '/api/projects',
          description: 'Listar proyectos inmobiliarios',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/projects/:id',
          description: 'Obtener proyecto por ID',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/projects',
          description: 'Crear nuevo proyecto',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'PUT',
          path: '/api/projects/:id',
          description: 'Actualizar proyecto existente',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'DELETE',
          path: '/api/projects/:id',
          description: 'Eliminar proyecto',
          authRequired: true,
          roles: ['ADMIN']
        }
      ],
      contracts: [
        {
          method: 'GET',
          path: '/api/contracts',
          description: 'Listar contratos con paginación y filtros',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/contracts/:id',
          description: 'Obtener contrato por ID',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/contracts/:id/estado-cuenta',
          description: 'Generar estado de cuenta del contrato',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/contracts',
          description: 'Crear nuevo contrato',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'PUT',
          path: '/api/contracts/:id',
          description: 'Actualizar contrato existente',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'DELETE',
          path: '/api/contracts/:id',
          description: 'Eliminar contrato',
          authRequired: true,
          roles: ['ADMIN']
        }
      ],
      payments: [
        {
          method: 'GET',
          path: '/api/payments',
          description: 'Listar pagos con paginación y filtros',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/payments/:id',
          description: 'Obtener pago por ID',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/payments/report',
          description: 'Reportar nuevo pago (con comprobante)',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'POST',
          path: '/api/payments/:id/approve',
          description: 'Aprobar pago reportado',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/payments/:id/reject',
          description: 'Rechazar pago reportado',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/payments/:id/receipt',
          description: 'Descargar recibo PDF de pago aprobado',
          authRequired: true,
          roles: ['ADMIN', 'COBROS', 'CLIENT']
        }
      ],
      reminders: [
        {
          method: 'GET',
          path: '/api/reminders/log',
          description: 'Historial de gestiones de cobranza',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/reminders/escalated',
          description: 'Contratos escalados para gestión manual',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/reminders/stats',
          description: 'Estadísticas mensuales de gestión',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/reminders/manual',
          description: 'Crear gestión manual de cobranza',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'POST',
          path: '/api/reminders/trigger-scan',
          description: 'Ejecutar escaneo manual de cobranza',
          authRequired: true,
          roles: ['ADMIN']
        },
        {
          method: 'POST',
          path: '/api/reminders/dapta-callback',
          description: 'Webhook para callbacks de Dapta AI',
          authRequired: false
        }
      ],
      dashboard: [
        {
          method: 'GET',
          path: '/api/dashboard/summary',
          description: 'Resumen general del dashboard',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/dashboard/ranking-morosos',
          description: 'Ranking de clientes morosos paginado',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/dashboard/recaudo-mensual',
          description: 'Análisis de recaudo mensual por año',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/dashboard/comportamiento',
          description: 'Análisis de comportamiento de clientes',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/dashboard/export/cartera',
          description: 'Exportar cartera completa a Excel',
          authRequired: true,
          roles: ['ADMIN', 'COBROS']
        },
        {
          method: 'GET',
          path: '/api/dashboard/client/summary',
          description: 'Resumen personal del cliente',
          authRequired: true,
          roles: ['CLIENT']
        }
      ],
      portal: [
        {
          method: 'GET',
          path: '/api/portal/home',
          description: 'Pantalla principal del portal del cliente',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'GET',
          path: '/api/portal/contract/:id',
          description: 'Detalle completo de un contrato',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'GET',
          path: '/api/portal/payments',
          description: 'Historial de pagos del cliente',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'POST',
          path: '/api/portal/report-payment',
          description: 'Reportar pago desde el portal',
          authRequired: true,
          roles: ['CLIENT']
        },
        {
          method: 'GET',
          path: '/api/portal/receipt/:paymentId',
          description: 'Descargar recibo PDF desde el portal',
          authRequired: true,
          roles: ['CLIENT']
        }
      ],
      import: [
        {
          method: 'POST',
          path: '/api/import/excel',
          description: 'Importar datos masivos desde archivo Excel',
          authRequired: true,
          roles: ['ADMIN']
        }
      ],
      system: [
        {
          method: 'GET',
          path: '/api/health',
          description: 'Estado de salud del sistema',
          authRequired: false
        },
        {
          method: 'GET',
          path: '/api/docs',
          description: 'Documentación de la API',
          authRequired: false
        }
      ]
    }
  }
}