const { PrismaClient } = require('prisma-client-custom');
const prisma = new PrismaClient();

async function updateExistingVoucherTags() {
    console.log('🔄 Updating existing vouchers with [IP] / [OP] tags in Narrative Log...');

    const vouchers = await prisma.$queryRawUnsafe(`
        SELECT id, voucher_number, reference_number, narration 
        FROM billing_vouchers 
        WHERE voucher_type = 'Receipt'
        ORDER BY id ASC
    `);

    console.log(`Found ${vouchers.length} receipt vouchers to process.`);

    let updatedCount = 0;

    for (const v of vouchers) {
        // Strip any existing [IP...] or [OP] prefix if previously added
        const baseNarration = v.narration.replace(/^\[(IP|OP)[^\]]*\]\s*/i, '').trim();

        // 1. Find matching Cashier Payment Request
        const req = await prisma.cashierPaymentRequest.findFirst({
            where: {
                OR: [
                    { invoiceNumber: v.reference_number },
                    { requestNumber: v.reference_number }
                ]
            }
        });

        let tag = '[OP]';

        if (req) {
            if (req.admissionId) {
                const adm = await prisma.admission.findUnique({
                    where: { id: req.admissionId },
                    select: { bedNumber: true }
                });
                tag = adm?.bedNumber ? `[IP - Bed ${adm.bedNumber}]` : `[IP]`;
            } else if (
                req.requestType === 'ADMISSION_ADVANCE' ||
                req.requestType === 'IP_ADMISSION' ||
                req.requestType === 'IP_FINAL_BILL'
            ) {
                tag = `[IP]`;
            } else if (
                req.opVisitId ||
                req.requestType === 'NEW_PATIENT' ||
                req.requestType === 'CONSULTATION'
            ) {
                tag = `[OP]`;
            } else {
                // Check if patient had an active admission at transaction time or currently
                const targetPatientId = req.patientId;
                if (targetPatientId) {
                    const adm = await prisma.admission.findFirst({
                        where: {
                            OR: [
                                { patientId: targetPatientId },
                                { patient: { patientId: targetPatientId } }
                            ],
                            status: 'admitted'
                        },
                        select: { bedNumber: true }
                    });
                    if (adm) {
                        tag = adm.bedNumber ? `[IP - Bed ${adm.bedNumber}]` : `[IP]`;
                    } else {
                        tag = `[OP]`;
                    }
                }
            }
        } else {
            // Fallback heuristics from narration
            if (/admission/i.test(baseNarration)) {
                tag = `[IP]`;
            } else {
                tag = `[OP]`;
            }
        }

        const newNarration = `${tag} ${baseNarration}`.trim();

        if (newNarration !== v.narration) {
            // Update billing_vouchers
            await prisma.$executeRawUnsafe(`
                UPDATE billing_vouchers 
                SET narration = ?, updated_at = NOW() 
                WHERE id = ?
            `, newNarration, v.id);

            // Update matching billing_voucher_entries
            await prisma.$executeRawUnsafe(`
                UPDATE billing_voucher_entries 
                SET narration = ? 
                WHERE voucher_id = ? AND narration = ?
            `, newNarration, v.id, v.narration);

            updatedCount++;
            console.log(`  ✓ ${v.voucher_number}: "${v.narration}" -> "${newNarration}"`);
        }
    }

    console.log(`\n✅ Completed! Successfully updated ${updatedCount} vouchers with [IP] / [OP] tags.`);
}

updateExistingVoucherTags()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
