const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
  await prisma.$executeRawUnsafe("DELETE FROM patient_grievances WHERE ticket_number = 'GRV-2026-0001'");
  console.log('Cleaned up test record.');
}

main().finally(() => prisma.$disconnect());
