import { PrismaClient } from '@prisma/client'

async function debugTenants() {
  const prisma = new PrismaClient()
  
  try {
    console.log('=== DEBUG TENANTS ===')
    
    // 1. Check admin tenant
    const admin = await prisma.admin.findFirst({
      where: { email: 'admin@alicante.com' }
    })
    console.log('Admin tenant:', admin?.tenantId)
    
    // 2. Check client tenants
    const clientTenants = await prisma.client.groupBy({
      by: ['tenantId'],
      _count: { id: true }
    })
    console.log('Client tenants:', clientTenants)
    
    // 3. Total clients
    const totalClients = await prisma.client.count()
    console.log('Total clients:', totalClients)
    
    // 4. Clients in admin tenant
    const clientsInAdminTenant = await prisma.client.count({
      where: { tenantId: admin?.tenantId }
    })
    console.log('Clients in admin tenant:', clientsInAdminTenant)
    
  } catch (error) {
    console.error('Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

debugTenants()