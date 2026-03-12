import { Router } from 'express'
import { ReminderController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'

const router = Router()
const reminderController = new ReminderController()

// ADMIN ROUTES - Protected with ADMIN/COBROS roles
router.get(
  '/log',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  reminderController.getReminderLogs
)

router.get(
  '/escalated',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  reminderController.getEscalatedContracts
)

router.post(
  '/manual',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  reminderController.createManualReminder
)

router.get(
  '/stats',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  reminderController.getMonthlyStats
)

// MANUAL TRIGGER - Only ADMIN can trigger manual scan
router.post(
  '/trigger-scan',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN']),
  reminderController.triggerManualScan
)

// PUBLIC WEBHOOK - No authentication for Dapta callbacks
router.post(
  '/dapta-callback',
  reminderController.handleDaptaCallback
)

export default router