import { Router } from 'express'
import { DashboardController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'

const router = Router()
const dashboardController = new DashboardController()

// ADMIN ROUTES - Protected with ADMIN/COBROS roles
router.get(
  '/summary',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  dashboardController.getSummary
)

router.get(
  '/ranking-morosos',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  dashboardController.getRankingMorosos
)

router.get(
  '/recaudo-mensual',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  dashboardController.getRecaudoMensual
)

router.get(
  '/comportamiento',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  dashboardController.getComportamiento
)

router.get(
  '/export/cartera',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  dashboardController.exportCartera
)

// CLIENT ROUTES - Protected with client authentication
router.get(
  '/client/summary',
  authMiddleware,
  tenantMiddleware,
  dashboardController.getClientSummary
)

export default router