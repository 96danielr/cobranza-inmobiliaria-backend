import multer from 'multer'
import path from 'path'
import fs from 'fs'

// Configurar storage para comprobantes de pago
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'uploads', 'comprobantes')
    
    // Crear directorio si no existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true })
    }
    
    cb(null, uploadPath)
  },
  filename: (req, file, cb) => {
    // Generar nombre único: timestamp_clientId_original
    const timestamp = Date.now()
    const clientId = (req as any).user?.clientId || 'unknown'
    const ext = path.extname(file.originalname)
    const name = `${timestamp}_${clientId}${ext}`
    cb(null, name)
  }
})

// Filtro de archivos para comprobantes de pago
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'application/pdf'
  ]

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Solo se permiten archivos JPG, JPEG, PNG o PDF'))
  }
}

// Configurar multer para comprobantes
export const uploadPaymentFile = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB máximo
  }
}).single('comprobante') // Campo esperado: 'comprobante'