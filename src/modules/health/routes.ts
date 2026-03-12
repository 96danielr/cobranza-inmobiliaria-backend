import { Router } from 'express'
import { HealthController } from './controller'

const router = Router()
const healthController = new HealthController()

// Health check endpoint - no authentication required
router.get('/', healthController.getHealth)

export default router