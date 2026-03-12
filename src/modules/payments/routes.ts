import { Router } from 'express'
import { PaymentController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'
import { uploadPaymentFile } from '../../middleware/uploadPayment'

const router = Router()
const paymentController = new PaymentController()

// CLIENT ROUTES - Protected with CLIENT role
router.post(
  '/report',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  uploadPaymentFile,
  paymentController.reportPayment
)

router.get(
  '/my-payments',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  paymentController.getMyPayments
)

router.get(
  '/:id/receipt',
  authMiddleware,
  roleMiddleware(['CLIENT']),
  paymentController.getPaymentReceipt
)

// ADMIN ROUTES - Protected with ADMIN/COBROS roles
router.get(
  '/pending',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  paymentController.getPendingPayments
)

router.get(
  '/all',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  paymentController.getAllPayments
)

router.put(
  '/:id/approve',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  paymentController.approvePayment
)

router.put(
  '/:id/reject',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN', 'COBROS']),
  paymentController.rejectPayment
)

export default router