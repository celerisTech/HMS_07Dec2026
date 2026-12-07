const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function syncAllPatientsToBilling() {
    console.log('🔄 Starting sync of HMS Patients to Billing Ledgers...');

    // Get active business_id
    let businessId = 239;
    try {
        const bizRow = await prisma.$queryRawUnsafe(
            `SELECT business_id FROM billing_settings LIMIT 1`
        );
        if (bizRow && bizRow.length > 0 && bizRow[0].business_id) {
            businessId = Number(bizRow[0].business_id);
        }
    } catch (_) {}

    console.log(`Using business_id: ${businessId}`);
    
    const patients = await prisma.patient.findMany({
        orderBy: { createdAt: 'asc' }
    });

    console.log(`Found ${patients.length} patients in HMS.`);

    let createdCount = 0;
    let updatedCount = 0;

    for (const patient of patients) {
        const fullName = `${patient.firstName} ${patient.lastName}`.replace(/\s*\[.*?\]/g, '').replace(/\s+/g, ' ').trim();
        const phone = patient.phone?.trim() || '';
        const email = patient.email?.trim() || null;
        const address = patient.address?.trim() || '';
        const city = patient.city?.trim() || null;
        const state = patient.state?.trim() || 'Tamil Nadu';
        const pincode = patient.pincode?.trim() || null;
        const contactPerson = patient.emergencyContactName?.trim() || fullName;

        const existing = await prisma.$queryRawUnsafe(
            `SELECT id FROM billing_ledgers WHERE ledger_code = ? LIMIT 1`,
            patient.patientId
        );

        if (existing && existing.length > 0) {
            await prisma.$executeRawUnsafe(
                `UPDATE billing_ledgers SET
                    ledger_name = ?,
                    ledger_group = 'Sundry Debtors',
                    ledger_type = 'Customer',
                    ledger_types = 'Customer',
                    phone_number = ?,
                    mobile = ?,
                    email = ?,
                    billing_address = ?,
                    shipping_address = ?,
                    city = ?,
                    state = ?,
                    pincode = ?,
                    shipping_city = ?,
                    shipping_state = ?,
                    shipping_pincode = ?,
                    contact_person_name = ?,
                    business_id = ?,
                    notes = ?,
                    is_active = 1,
                    updated_at = NOW()
                WHERE id = ?`,
                fullName,
                phone,
                phone,
                email,
                address,
                address,
                city,
                state,
                pincode,
                city,
                state,
                pincode,
                contactPerson,
                businessId,
                `Hospital Patient - ${patient.patientId}`,
                existing[0].id
            );
            updatedCount++;
            console.log(`  ↻ Updated: ${patient.patientId} - ${fullName}`);
        } else {
            await prisma.$executeRawUnsafe(
                `INSERT INTO billing_ledgers (
                    ledger_name,
                    ledger_code,
                    ledger_group,
                    ledger_type,
                    ledger_types,
                    balance_type,
                    opening_balance,
                    current_balance,
                    contact_person_name,
                    phone_number,
                    mobile,
                    email,
                    billing_address,
                    shipping_address,
                    city,
                    state,
                    pincode,
                    shipping_city,
                    shipping_state,
                    shipping_pincode,
                    gst_registration_type,
                    default_gst_percentage,
                    credit_limit_amount,
                    credit_days,
                    is_active,
                    is_default,
                    default_payment_mode,
                    business_id,
                    notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                fullName,
                patient.patientId,
                'Sundry Debtors',
                'Customer',
                'Customer',
                'Dr',
                0.00,
                0.00,
                contactPerson,
                phone,
                phone,
                email,
                address,
                address,
                city,
                state,
                pincode,
                city,
                state,
                pincode,
                'Unregistered',
                0.00,
                0.00,
                0,
                1,
                0,
                'Cash',
                businessId,
                `Hospital Patient - ${patient.patientId}`
            );
            createdCount++;
            console.log(`  + Created: ${patient.patientId} - ${fullName}`);
        }
    }

    console.log(`\n✅ Sync complete: ${createdCount} created, ${updatedCount} updated.`);
}

syncAllPatientsToBilling()
    .catch((err) => {
        console.error('❌ Sync failed:', err);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
