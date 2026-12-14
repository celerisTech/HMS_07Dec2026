import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

function normalizePrescriptionRoute(route?: string | null): string | null {
    if (!route) return null;
    const r = String(route).trim().toUpperCase();
    if (r === 'PO' || r === 'ORAL') return 'ORAL';
    if (r === 'IV' || r === 'IM' || r === 'SC' || r === 'TOPICAL' || r === 'INHALATION' || r === 'OTHER') return r;
    if (r === 'INH' || r === 'NEB') return 'INHALATION';
    if (r === 'TOP' || r === 'LA') return 'TOPICAL';
    return 'OTHER';
}

/**
 * Creates a SENT entry in op_prescriptions + op_prescription_items for IP medications
 * tagged with "IP Billing" so external Pharmacy Billing (HMS_BIllingSara) picks them up.
 */
async function _hms_POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const admissionId = params.id;
        const body = await request.json();
        const items = Array.isArray(body?.items) ? body.items : [];
        const advice = typeof body?.advice === 'string' ? body.advice.trim() : '';

        if (items.length === 0) {
            return NextResponse.json({ success: false, error: 'No medication items provided' }, { status: 400 });
        }

        const admission = await prisma.admission.findUnique({
            where: { id: admissionId },
            select: {
                id: true,
                patientId: true,
                doctorId: true,
                roomNumber: true,
                bedNumber: true,
            },
        });

        if (!admission) {
            return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
        }

        // Reuse patient's latest OPVisit if available; otherwise create a completed IP-billing anchor visit
        let opVisit = await prisma.oPVisit.findFirst({
            where: { patientId: admission.patientId },
            orderBy: [{ visitDate: 'desc' }, { createdAt: 'desc' }],
            select: { id: true, doctorId: true },
        });

        if (!opVisit) {
            let fallbackDoctorId = admission.doctorId;
            if (!fallbackDoctorId) {
                const anyDoc = await prisma.employee.findFirst({
                    where: { employeeType: 'DOCTOR', employmentStatus: 'ACTIVE' },
                    select: { id: true },
                });
                fallbackDoctorId = anyDoc?.id || '';
            }
            opVisit = await prisma.oPVisit.create({
                data: {
                    visitDate: new Date(),
                    tokenNumber: 0,
                    patientId: admission.patientId,
                    doctorId: fallbackDoctorId,
                    status: 'COMPLETED',
                    currentStation: 'COMPLETED',
                    visitType: 'IP_BILLING',
                    chiefComplaint: 'IP Billing',
                },
                select: { id: true, doctorId: true },
            });
        }

        const bedLabel = [admission.roomNumber, admission.bedNumber].filter(Boolean).join(' / ');
        const ipDescription = [
            'IP Billing',
            bedLabel ? `Bed: ${bedLabel}` : '',
            advice || '',
        ].filter(Boolean).join(' - ');

        const prescriptionId = crypto.randomUUID();
        const now = new Date();

        await prisma.$executeRawUnsafe(
            `INSERT INTO op_prescriptions
            (id, opVisitId, generalInstructions, imageUrl, prescribedBy, status, sentAt, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            prescriptionId,
            opVisit.id,
            ipDescription,
            null,
            admission.doctorId || opVisit.doctorId,
            'SENT',
            now,
            now,
            now
        );

        const placeholders = items.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const values: any[] = [];
        for (const item of items) {
            const qtyNum = item.quantity !== undefined && item.quantity !== null ? parseInt(String(item.quantity), 10) : null;
            values.push(
                crypto.randomUUID(),
                prescriptionId,
                String(item.medicineName || item.name || 'Medication'),
                item.dosage && item.dosage !== '—' ? String(item.dosage) : null,
                normalizePrescriptionRoute(item.route),
                item.frequency && item.frequency !== '—' ? String(item.frequency) : null,
                item.duration ? String(item.duration).replace(/^×\s*/, '') : null,
                qtyNum && !isNaN(qtyNum) && qtyNum > 0 ? qtyNum : null,
                item.beforeAfterFood ? String(item.beforeAfterFood) : null,
                item.instructions ? String(item.instructions) : 'IP Billing',
                now,
                now
            );
        }

        await prisma.$executeRawUnsafe(
            `INSERT INTO op_prescription_items
            (id, prescriptionId, medicineName, dosage, route, frequency, duration, quantity, beforeAfterFood, instructions, createdAt, updatedAt)
            VALUES ${placeholders}`,
            ...values
        );

        return NextResponse.json({
            success: true,
            prescriptionId,
            description: ipDescription,
            itemCount: items.length,
        });
    } catch (error: any) {
        console.error('Error sending IP medications to pharmacy billing:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to send IP medications to pharmacy billing', details: error?.message },
            { status: 500 }
        );
    }
}

export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
