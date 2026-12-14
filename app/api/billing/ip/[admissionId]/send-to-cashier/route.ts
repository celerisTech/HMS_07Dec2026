import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalTodayYMD } from '@/lib/utils/time';

// POST /api/billing/ip/[admissionId]/send-to-cashier
// Creates a CashierPaymentRequest using the already-calculated total from the frontend.
// The frontend /calculate API uses the pricing portal for accurate amounts —
// we trust that total rather than re-calculating on the backend.
async function _hms_POST(
    request: NextRequest,
    { params }: { params: { admissionId: string } }
) {
    try {
        const { admissionId } = params;
        const body = await request.json();
        const { amount, breakdown, opVisitData } = body;

        if (amount === undefined || amount === null || isNaN(parseFloat(amount.toString()))) {
            return NextResponse.json({ success: false, error: 'Invalid amount' }, { status: 400 });
        }

        // Load admission
        const admission = await prisma.admission.findUnique({
            where: { id: admissionId },
            include: { patient: true, doctor: true }
        });
        if (!admission) {
            return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
        }

        // Prevent duplicate pending requests
        const existing = await prisma.cashierPaymentRequest.findFirst({
            where: { admissionId, requestType: 'IP_FINAL_BILL', status: 'PENDING' }
        });
        if (existing) {
            return NextResponse.json({
                success: false,
                error: `A pending IP bill is already at the cashier (Ref: ${existing.requestNumber}). Please collect that payment first.`,
                existingRequest: existing
            }, { status: 409 });
        }

        // Generate request number (same convention as the existing cashier API)
        const hospitalTz = await getServerHospitalTimezone();
        const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
        const startOfDay = getHospitalDayRange(new Date(), hospitalTz).start;
        const countToday = await prisma.cashierPaymentRequest.count({
            where: { createdAt: { gte: startOfDay } }
        });
        const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
        const requestNumber = `REQ-${dateStr}-${(countToday + 1).toString().padStart(3, '0')}-${randomStr}`;

        const doctor = admission.doctor as any;
        const payRequest = await prisma.cashierPaymentRequest.create({
            data: {
                requestNumber,
                requestType: 'IP_FINAL_BILL',
                status: 'PENDING',
                amount: parseFloat(amount.toString()),
                patientId: admission.patientId,
                patientName: `${admission.patient.firstName} ${admission.patient.lastName}`,
                doctorName: doctor ? `Dr. ${doctor.firstName} ${doctor.lastName}` : null,
                admissionId,
                notes: breakdown || null,
                opVisitData: opVisitData || null,
            } as any
        });

        return NextResponse.json({ success: true, data: payRequest });
    } catch (error: any) {
        console.error('Error sending IP bill to cashier:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to send bill' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT', 'FRONT_DESK', 'RECEPTIONIST']);
