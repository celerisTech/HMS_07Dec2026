const { PrismaClient } = require('prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
  console.log('Creating surgical_notes table if not exists...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`surgical_notes\` (
      \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
      \`admissionId\` VARCHAR(191) NOT NULL,
      \`surgeryName\` VARCHAR(255) NOT NULL,
      \`procedureDate\` DATETIME NOT NULL,
      \`surgeryTime\` VARCHAR(50) NULL,
      \`surgeonName\` VARCHAR(255) NOT NULL,
      \`assistantSurgeon\` VARCHAR(255) NULL,
      \`anesthesiologist\` VARCHAR(255) NULL,
      \`anesthesiaType\` VARCHAR(100) NULL,
      \`preOpDiagnosis\` TEXT NULL,
      \`postOpDiagnosis\` TEXT NULL,
      \`operativeFindings\` TEXT NULL,
      \`surgicalTechnique\` TEXT NULL,
      \`implants\` TEXT NULL,
      \`bloodLoss\` VARCHAR(100) NULL,
      \`specimensSent\` TEXT NULL,
      \`postOpInstructions\` TEXT NULL,
      \`status\` VARCHAR(50) DEFAULT 'COMPLETED',
      \`createdAt\` DATETIME DEFAULT CURRENT_TIMESTAMP,
      \`updatedAt\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX (\`admissionId\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  console.log('surgical_notes table verified / created successfully!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
