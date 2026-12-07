const { PrismaClient } = require('prisma-client-custom');
const prisma = new PrismaClient();

async function cleanPatientLedgers() {
    console.log('🔄 Cleaning patient names and notes in billing_ledgers table...');

    // 1. Fetch all patients from HMS for exact name mapping
    const patients = await prisma.patient.findMany();
    const patientMap = new Map();
    patients.forEach(p => patientMap.set(p.patientId, p));

    // 2. Fetch all ledgers that have PAT code or contain brackets / IP / OP
    const ledgers = await prisma.$queryRawUnsafe(`
        SELECT id, ledger_name, ledger_code, notes, ledger_group
        FROM billing_ledgers
        WHERE ledger_code LIKE 'PAT%' 
           OR ledger_name LIKE '%[%' 
           OR ledger_name LIKE '%]%'
           OR notes LIKE '%[%'
           OR notes LIKE '%(OP)%'
    `);

    console.log(`Found ${ledgers.length} ledgers to inspect and clean.`);

    let cleanedCount = 0;

    for (const l of ledgers) {
        let cleanName = l.ledger_name;
        if (l.ledger_code && patientMap.has(l.ledger_code)) {
            const p = patientMap.get(l.ledger_code);
            cleanName = `${p.firstName} ${p.lastName}`.replace(/\s+/g, ' ').trim();
        } else {
            cleanName = cleanName.replace(/\s*\[.*?\]/g, '').replace(/\s+/g, ' ').trim();
        }

        let cleanNotes = l.notes;
        if (l.ledger_code) {
            cleanNotes = `Hospital Patient - ${l.ledger_code}`;
        } else if (cleanNotes) {
            cleanNotes = cleanNotes.replace(/\s*\[.*?\]/g, '').replace(/\s*\(OP\)/gi, '').trim();
        }

        const nameChanged = cleanName !== l.ledger_name;
        const notesChanged = cleanNotes !== l.notes;

        if (nameChanged || notesChanged) {
            await prisma.$executeRawUnsafe(`
                UPDATE billing_ledgers 
                SET ledger_name = ?, notes = ?, updated_at = NOW() 
                WHERE id = ?
            `, cleanName, cleanNotes, l.id);

            cleanedCount++;
            console.log(`  ✓ Cleaned ID ${l.id} (${l.ledger_code}): "${l.ledger_name}" -> "${cleanName}"`);
        }
    }

    console.log(`\n✅ Completed! Successfully cleaned ${cleanedCount} ledgers in billing_ledgers table.`);
}

cleanPatientLedgers()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
