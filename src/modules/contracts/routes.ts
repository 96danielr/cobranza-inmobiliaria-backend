import { Router } from 'express'
import { ContractController } from './controller'
import { authMiddleware, roleMiddleware, tenantMiddleware } from '../../middleware/auth'

const router = Router()
const contractController = new ContractController()

// Todas las rutas requieren autenticación y permisos de ADMIN o COBROS
router.use(authMiddleware, tenantMiddleware, roleMiddleware(['ADMIN', 'COBROS']))

router.get('/', contractController.getContracts)
router.get('/:id', contractController.getContractById)
router.post('/', contractController.createContract)
router.put('/:id', contractController.updateContract)
router.get('/:id/estado-cuenta', contractController.getEstadoCuenta)

export default router