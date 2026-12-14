import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getMedications(params.id);
            if (cached) return NextResponse.json(cached);
        }

        const hospitalTz = await getServerHospitalTimezone();
        const today = getHospitalDayRange(new Date(), hospitalTz).start;

        const medications = await prisma.iPMedication.findMany({
            where: { admissionId: params.id },
            include: {
                administrations: true
            },
            orderBy: { createdAt: 'desc' }
        });

        ipServerCache.setMedications(params.id, medications);

        return NextResponse.json(medications);
    } catch (error: any) {
        console.error('Error fetching medications:', error);
        return NextResponse.json({ error: 'Failed to fetch medications', details: error.message }, { status: 500 });
    }
}


async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { medicineName, dosage, route, frequency, duration, startDate, endDate, prescribedBy, notes, cost, itemId } = body;

        console.log(`[DEBUG] Adding medication for admissionId: ${params.id}`, body);
        const admission = await prisma.admission.findUnique({
            where: { id: params.id },
            include: { patient: true, doctor: true }
        });

        if (!admission) {
            console.error(`[DEBUG] Admission not found: ${params.id}`);
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        // Calculate doses per day from frequency
        let dosesPerDay = 1;
        if (frequency) {
            const f = String(frequency).toLowerCase().trim();
            if (['od', 'hs', 'once'].includes(f)) {
                dosesPerDay = 1;
            } else if (['bd', 'bid', 'twice'].includes(f)) {
                dosesPerDay = 2;
            } else if (['tds', 'tid', 'thrice'].includes(f)) {
                dosesPerDay = 3;
            } else if (['qid'].includes(f)) {
                dosesPerDay = 4;
            } else if (f.includes('-')) {
                const parts = f.split('-').map(p => parseInt(p.trim(), 10) || 0);
                const sum = parts.reduce((a, b) => a + b, 0);
                dosesPerDay = sum > 0 ? sum : 1;
            } else if (!isNaN(Number(f))) {
                dosesPerDay = Math.max(1, parseInt(f, 10));
            }
        }

        // Calculate duration days
        let days = 1;
        if (duration) {
            const parsedDays = parseInt(String(duration).replace(/\D+/g, ''), 10);
            if (!isNaN(parsedDays) && parsedDays > 0) {
                days = parsedDays;
            }
        }

        const explicitQty = body.quantity ? Number(body.quantity) : null;
        const totalDeductQty = (explicitQty && explicitQty > 0) ? explicitQty : (dosesPerDay * days);

        // Find pharmacy item id and pricing
        let pharmacyItemId: number | string | null = itemId || null;
        let itemUnitPrice = 0;
        try {
            if (medicineName) {
                const foundItems: any[] = await prisma.$queryRawUnsafe(
                    `SELECT id, sale_rate, mrp FROM billing_items 
                     WHERE is_active = 1 AND (item_name = ? OR item_code = ? OR generic_name = ?)
                     LIMIT 1`,
                    medicineName, medicineName, medicineName
                );
                if (foundItems && foundItems.length > 0) {
                    pharmacyItemId = pharmacyItemId || foundItems[0].id;
                    itemUnitPrice = parseFloat(foundItems[0].sale_rate || foundItems[0].mrp || '0');
                } else {
                    // Fallback to fuzzy substring match
                    const likeItems: any[] = await prisma.$queryRawUnsafe(
                        `SELECT id, sale_rate, mrp FROM billing_items 
                         WHERE is_active = 1 AND (item_name LIKE ? OR generic_name LIKE ?)
                         LIMIT 1`,
                        `%${medicineName}%`, `%${medicineName}%`
                    );
                    if (likeItems && likeItems.length > 0) {
                        pharmacyItemId = pharmacyItemId || likeItems[0].id;
                        itemUnitPrice = parseFloat(likeItems[0].sale_rate || likeItems[0].mrp || '0');
                    }
                }
            }
            if (pharmacyItemId && itemUnitPrice === 0) {
                const itemById: any[] = await prisma.$queryRawUnsafe(
                    `SELECT id, sale_rate, mrp FROM billing_items WHERE id = ? LIMIT 1`,
                    pharmacyItemId
                );
                if (itemById && itemById.length > 0) {
                    itemUnitPrice = parseFloat(itemById[0].sale_rate || itemById[0].mrp || '0');
                }
            }
        } catch (itemErr) {
            console.warn('Could not query billing_items price:', itemErr);
        }

        let stockDeducted = 0;
        try {
            if (pharmacyItemId && totalDeductQty > 0) {
                // Deduct master stock
                await prisma.$executeRawUnsafe(
                    `UPDATE billing_items SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) WHERE id = ?`,
                    totalDeductQty, pharmacyItemId
                ).catch((err) => console.error('Error deducting billing_items stock:', err));

                // Deduct branch stock (branch_id = 1)
                await prisma.$executeRawUnsafe(
                    `UPDATE billing_branch_stock SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) WHERE item_id = ? AND branch_id = 1`,
                    totalDeductQty, pharmacyItemId
                ).catch((err) => console.error('Error deducting billing_branch_stock:', err));

                stockDeducted = totalDeductQty;
            }
        } catch (stockErr) {
            console.warn('Could not deduct stock:', stockErr);
        }

        const calculatedCost = cost 
            ? parseFloat(cost) 
            : (itemUnitPrice > 0 && totalDeductQty > 0 ? (totalDeductQty * itemUnitPrice) : (itemUnitPrice > 0 ? itemUnitPrice : null));

        const auditNote = stockDeducted > 0 && pharmacyItemId 
            ? `[PHARMA_DEDUCT:itemId=${pharmacyItemId}:qty=${stockDeducted}]` 
            : '';
        const combinedNotes = notes ? (auditNote ? `${notes} ${auditNote}` : notes) : (auditNote || null);

        const medication = await prisma.iPMedication.create({
            data: {
                admissionId: params.id,
                medicineName: medicineName || "Test Medicine",
                dosage: dosage || "N/A",
                route: route || "ORAL",
                frequency: frequency || "N/A",
                duration: duration || null,
                startDate: startDate ? new Date(startDate) : new Date(),
                endDate: endDate ? new Date(endDate) : null,
                prescribedBy: prescribedBy || (admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : null),
                notes: combinedNotes,
                cost: (frequency === 'IV_FLUID' || duration === 'IV Fluid' || String(notes || '').includes('[IV_FLUID]')) ? null : calculatedCost
            }
        });

        console.log(`[DEBUG] Medication created:`, medication.id, `Stock deducted:`, stockDeducted);
        ipServerCache.invalidateMedications(params.id);
        ipServerCache.invalidateAdmissionDetails(params.id);

        return NextResponse.json({ ...medication, stockDeducted });
    } catch (error: any) {
        console.error('Error adding medication:', error);
        return NextResponse.json({ error: 'Failed to add medication', details: error?.message || 'Unknown error' }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const { searchParams } = new URL(request.url);
        const medId = searchParams.get('medId');
        if (!medId) {
            return NextResponse.json({ error: 'Medication ID is required' }, { status: 400 });
        }

        const med = await prisma.iPMedication.findUnique({
            where: { id: medId }
        });

        if (med && med.notes && med.notes.includes('PHARMA_DEDUCT:')) {
            const match = med.notes.match(/PHARMA_DEDUCT:itemId=([^:]+):qty=(\d+)/);
            if (match) {
                const returnItemId = match[1];
                const returnQty = parseInt(match[2], 10);
                if (returnItemId && returnQty > 0) {
                    await prisma.$executeRawUnsafe(
                        `UPDATE billing_items SET current_stock = COALESCE(current_stock, 0) + ? WHERE id = ?`,
                        returnQty, returnItemId
                    ).catch(() => {});
                    await prisma.$executeRawUnsafe(
                        `UPDATE billing_branch_stock SET current_stock = COALESCE(current_stock, 0) + ? WHERE item_id = ? AND branch_id = 1`,
                        returnQty, returnItemId
                    ).catch(() => {});
                }
            }
        }

        await prisma.iPMedicationAdministration.deleteMany({
            where: { medicationId: medId }
        });

        await prisma.iPMedication.delete({
            where: { id: medId }
        });

        ipServerCache.invalidateMedications(params.id);
        ipServerCache.invalidateAdmissionDetails(params.id);

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error deleting medication:', error);
        return NextResponse.json({ error: 'Failed to delete medication', details: error?.message || 'Unknown error' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
