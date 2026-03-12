import { Router } from 'express'
import { DocsController } from './controller'

const router = Router()
const docsController = new DocsController()

// API Documentation endpoint - no authentication required
router.get('/', docsController.getDocs)

export default router