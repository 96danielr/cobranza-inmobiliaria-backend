import { Router } from 'express'
import { ImportController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'
import { uploadExcel } from '../../middleware/upload'

const router = Router()
const importController = new ImportController()

// Solo admins pueden importar Excel
router.post(
  '/excel',
  authMiddleware,
  tenantMiddleware,
  roleMiddleware(['ADMIN']),
  uploadExcel,
  importController.importExcel
)

export default router