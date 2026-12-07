const { PrismaClient } = require('prisma-client-custom');
const p = new PrismaClient();

async function clean() {
  await p.$executeRawUnsafe('DELETE FROM patient_consents WHERE patientId = "pat-demo-001"');
  await p.$executeRawUnsafe('DELETE FROM clinical_risk_assessments WHERE patientId = "pat-demo-001"');
  await p.$executeRawUnsafe('DELETE FROM clinical_audit_logs WHERE patientId = "pat-demo-001"');
  await p.$executeRawUnsafe('DELETE FROM clinical_incidents WHERE incidentNumber = "INC-2026-0001"');
  console.log('Cleaned test records successfully');
}

clean().catch(console.error).finally(() => p.$disconnect());
