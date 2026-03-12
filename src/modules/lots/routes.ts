import { Router } from 'express'
import { LotController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'

const router = Router()
const lotController = new LotController()

// Todas las rutas requieren autenticación y permisos de ADMIN
router.use(authMiddleware, tenantMiddleware, roleMiddleware(['ADMIN']))

// Project routes
router.get('/projects', lotController.getProjects)
router.post('/projects', lotController.createProject)

// Lot routes
router.get('/', lotController.getLots)
router.get('/:id', lotController.getLotById)
router.post('/', lotController.createLot)
router.put('/:id', lotController.updateLot)
router.delete('/:id', lotController.deleteLot)

export default router