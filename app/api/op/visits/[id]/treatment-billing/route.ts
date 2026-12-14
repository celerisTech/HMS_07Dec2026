import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalTodayYMD } from '@/lib/utils/time';

export const dynamic = 'force-dynamic';

async function _hms_POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const visitId = params.id;
        const body = await request.json();
        const { treatments } = body;

        if (!Array.isArray(treatments) || treatments.length === 0) {
            return NextResponse.json({ success: false, error: 'No treatments provided' }, { status: 400 });
        }

        const visit = await prisma.oPVisit.findUnique({
            where: { id: visitId },
            include: {
                patient: true,
                doctor: true,
            }
        });

        if (!visit) {
            return NextResponse.json({ success: false, error: 'Visit not found' }, { status: 404 });
        }

        // Calculate total amount
        const totalAmount = treatments.reduce((sum: number, t: any) => {
            const qty = Number(t.quantity || 1);
            const rate = Number(t.rate || 0);
            return sum + (qty * rate);
        }, 0);

        // Generate Request Number
        const hospitalTz = await getServerHospitalTimezone();
        const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
        const startOfDay = getHospitalDayRange(new Date(), hospitalTz).start;
        const count = await prisma.cashierPaymentRequest.count({
            where: {
                createdAt: {
                    gte: startOfDay,
                }
            }
        });
        const requestNumber = `REQ-${dateStr}-${(count + 1).toString().padStart(3, '0')}-TX`;

        const treatmentDescriptions = treatments.map((t: any) =>
            `${t.treatmentName} (Qty: ${t.quantity || 1})${t.notes ? ` - ${t.notes}` : ''}`
        ).join('; ');

        // Create CashierPaymentRequest
        const paymentRequest = await prisma.cashierPaymentRequest.create({
            data: {
                requestNumber,
                requestType: 'TREATMENT',
                patientId: visit.patientId,
                patientName: `${visit.patient.firstName} ${visit.patient.lastName || ''}`.trim(),
                opVisitId: visit.id,
                doctorName: `Dr. ${visit.doctor.firstName} ${visit.doctor.lastName || ''}`.trim(),
                amount: totalAmount,
                status: 'PENDING',
                requestedBy: session.username || 'Doctor',
                notes: `Clinical Treatments Advised: ${treatmentDescriptions}`,
                opVisitData: JSON.stringify(treatments)
            }
        });

        // Update OP Visit currentStation to BILLING so Cashier knows patient is queued
        await prisma.oPVisit.update({
            where: { id: visitId },
            data: { currentStation: 'BILLING' }
        });

        return NextResponse.json({
            success: true,
            data: {
                paymentRequest,
                message: 'Treatment billing request successfully queued for Cashier payment'
            }
        });
    } catch (error: any) {
        console.error('Error creating treatment billing request:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to queue treatment billing' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
