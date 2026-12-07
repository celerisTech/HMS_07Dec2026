const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
  const tests = [
    { id: 'eye-exam-001', testName: 'Eye Examination', category: 'Eye', price: 500 },
    { id: 'opt-rx-001', testName: 'Optical Prescription', category: 'Eye', price: 300 }
  ];

  for (const test of tests) {
    try {
      await prisma.$executeRawUnsafe(
        'INSERT INTO diagnostic_tests (id, testName, category, price, createdAt, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON DUPLICATE KEY UPDATE updatedAt=CURRENT_TIMESTAMP',
        test.id, test.testName, test.category, test.price
      );
      console.log(`Successfully registered ${test.testName}`);
    } catch (e) {
      console.error(`Error registering ${test.testName}:`, e.message);
    }
  }
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
