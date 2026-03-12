import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seeding...')

  // Crear tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Inmobiliaria Alicante',
      nit: '900123456-7',
      phone: '+57 300 123 4567',
      address: 'Carrera 43A #24-15, Medellín, Colombia',
      bankInfo: {
        banco: 'Bancolombia',
        tipoCuenta: 'Ahorros',
        numeroCuenta: '12345678901',
        titular: 'Inmobiliaria Alicante S.A.S'
      }
    }
  })

  console.log(`✅ Tenant creado: ${tenant.name} (ID: ${tenant.id})`)

  // Crear admin principal
  const hashedAdminPassword = await bcrypt.hash('admin123', 10)
  const admin = await prisma.adminUser.create({
    data: {
      tenantId: tenant.id,
      email: 'admin@alicante.com',
      password: hashedAdminPassword,
      fullName: 'Administrador Principal',
      role: 'ADMIN'
    }
  })

  console.log(`✅ Admin creado: ${admin.email} (ID: ${admin.id})`)

  // Crear 3 clientes de prueba
  const hashedPin = await bcrypt.hash('1234', 10)
  
  const clients = await Promise.all([
    prisma.client.create({
      data: {
        tenantId: tenant.id,
        cedula: '12345678',
        fullName: 'Juan Carlos Pérez',
        phone: '+57 300 111 2222',
        pin: hashedPin,
        behaviorTag: 'DISPUESTO'
      }
    }),
    prisma.client.create({
      data: {
        tenantId: tenant.id,
        cedula: '87654321',
        fullName: 'María Elena Rodríguez',
        phone: '+57 300 333 4444',
        pin: hashedPin,
        behaviorTag: 'INDECISO'
      }
    }),
    prisma.client.create({
      data: {
        tenantId: tenant.id,
        cedula: '11223344',
        fullName: 'Carlos Alberto Gómez',
        phone: '+57 300 555 6666',
        pin: hashedPin,
        behaviorTag: 'EVASIVO'
      }
    })
  ])

  clients.forEach((client, index) => {
    console.log(`✅ Cliente ${index + 1} creado: ${client.fullName} - Cédula: ${client.cedula}`)
  })

  // Crear un proyecto de ejemplo
  const project = await prisma.project.create({
    data: {
      tenantId: tenant.id,
      name: 'Urbanización Villa Esperanza',
      location: 'Sabaneta, Antioquia',
      description: 'Hermosa urbanización con lotes de diferentes tamaños en zona residencial exclusiva'
    }
  })

  console.log(`✅ Proyecto creado: ${project.name} (ID: ${project.id})`)

  // Crear algunos lotes de ejemplo
  const lots = await Promise.all([
    prisma.lot.create({
      data: {
        projectId: project.id,
        manzana: 'A',
        nomenclatura: 'A-01',
        areaTotalM2: 120.5,
        valorTotal: 85000000.00,
        valorM2: 705394.19,
        status: 'DISPONIBLE'
      }
    }),
    prisma.lot.create({
      data: {
        projectId: project.id,
        manzana: 'A',
        nomenclatura: 'A-02',
        areaTotalM2: 100.0,
        valorTotal: 70000000.00,
        valorM2: 700000.00,
        status: 'VENDIDO'
      }
    }),
    prisma.lot.create({
      data: {
        projectId: project.id,
        manzana: 'B',
        nomenclatura: 'B-01',
        areaTotalM2: 95.5,
        valorTotal: 68000000.00,
        valorM2: 712041.88,
        status: 'RESERVADO'
      }
    })
  ])

  lots.forEach((lot, index) => {
    console.log(`✅ Lote ${index + 1} creado: ${lot.manzana}-${lot.nomenclatura} - ${lot.areaTotalM2}m² - $${lot.valorTotal}`)
  })

  console.log('\n🎉 Seeding completado exitosamente!')
  console.log('\n📊 Datos de prueba creados:')
  console.log(`🏢 Tenant: ${tenant.name}`)
  console.log(`👤 Admin: ${admin.email} | Password: admin123`)
  console.log(`👥 Clientes: ${clients.length} clientes con PIN: 1234`)
  console.log(`🏘️  Proyecto: ${project.name}`)
  console.log(`🏠 Lotes: ${lots.length} lotes creados`)
  console.log('\n🚀 Puedes iniciar el servidor con: npm run dev')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error('❌ Error durante el seeding:', e)
    await prisma.$disconnect()
    process.exit(1)
  })