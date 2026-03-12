import { Router } from 'express'
import { AuthController } from './controller'
import { authMiddleware, roleMiddleware } from '../../middleware/auth'

const router = Router()
const authController = new AuthController()

// CLIENT ROUTES
router.post('/client/login', authController.clientLogin)
router.post('/client/change-pin', authMiddleware, roleMiddleware(['CLIENT']), authController.clientChangePin)

// ADMIN ROUTES
router.post('/admin/login', authController.adminLogin)
router.post('/admin/register', authMiddleware, roleMiddleware(['ADMIN']), authController.adminRegister)

// SHARED ROUTES
router.get('/profile', authMiddleware, authController.getProfile)

export default router