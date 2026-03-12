import { Router } from 'express'
import { PortalController } from './controller'
import { authMiddleware, roleMiddleware } from '../../middleware/auth'
import { uploadExcel } from '../../middleware/upload'

const router = Router()
const portalController = new PortalController()

// CLIENT PORTAL ROUTES - All protected with CLIENT role
router.get(
  '/home',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  portalController.getHome
)

router.get(
  '/contract/:id',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  portalController.getContract
)

router.get(
  '/payments',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  portalController.getPayments
)

router.post(
  '/report-payment',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  uploadExcel,
  portalController.reportPayment
)

router.get(
  '/receipt/:paymentId',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  portalController.getReceipt
)

export default router