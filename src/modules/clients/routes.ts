import { Router } from 'express'
import { ClientController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'

const router = Router()
const clientController = new ClientController()

// Todas las rutas requieren autenticación y permisos de ADMIN o COBROS
router.use(authMiddleware, tenantMiddleware, roleMiddleware(['ADMIN', 'COBROS']))

router.get('/', clientController.getClients)
router.get('/:id', clientController.getClientById)
router.post('/', clientController.createClient)
router.put('/:id', clientController.updateClient)
router.delete('/:id', clientController.deleteClient)

export default router