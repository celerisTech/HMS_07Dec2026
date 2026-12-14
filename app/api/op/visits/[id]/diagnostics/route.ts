import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalTodayYMD } from '@/lib/utils/time';

async function _hms_POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const opVisitId = params.id;
        const body = await request.json();
        const { items, totalCost, notes } = body;

        if (!items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ success: false, error: 'No diagnostic items provided' }, { status: 400 });
        }

        // Fetch OPVisit to get patientId and doctorName
        const opVisit = await prisma.oPVisit.findUnique({
            where: { id: opVisitId },
            include: { patient: true, doctor: true }
        });

        if (!opVisit) {
            return NextResponse.json({ success: false, error: 'OP Visit not found' }, { status: 404 });
        }

        // Create the DiagnosticOrder and DiagnosticOrderItems
        // Fetch dynamic prices from the Master table
        const testMaster = await prisma.diagnosticTest.findMany();
        const priceMap = new Map(testMaster.map((t: any) => [t.testName, Number(t.price)]));

        let calculatedTotal = 0;
        const itemsWithPrices: any[] = items.map((item: any) => {
            const masterPrice = Number(priceMap.get(item.scanType) || 0);
            const itemPrice = item.cost !== undefined ? Number(item.cost) : masterPrice;
            calculatedTotal += itemPrice;
            return {
                bodyPart: item.bodyPart,
                scanType: item.scanType,
                cost: itemPrice,
                status: 'PENDING'
            };
        });

        const newOrder = await prisma.diagnosticOrder.create({
            data: {
                opVisitId,
                patientId: opVisit.patientId,
                doctorId: opVisit.doctorId,
                notes,
                status: 'PENDING_PAYMENT',
                items: {
                    create: itemsWithPrices
                }
            },
            include: { items: true }
        });

        // Use the higher of provided totalCost or calculatedTotal as a safeguard
        const finalAmount = Math.max(Number(totalCost || 0), calculatedTotal);

        // Generate Request Number
        const hospitalTz = await getServerHospitalTimezone();
        const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
        const startOfDay = getHospitalDayRange(new Date(), hospitalTz).start;
        const countStr = await prisma.cashierPaymentRequest.count({
            where: {
                createdAt: {
                    gte: startOfDay,
                }
            }
        });
        const requestNumber = `REQ-${dateStr}-${(countStr + 1).toString().padStart(3, '0')}`;

        // Create CashierPaymentRequest
        const paymentRequest = await prisma.cashierPaymentRequest.create({
            data: {
                requestNumber,
                requestType: 'DIAGNOSTIC',
                patientId: opVisit.patientId,
                patientName: `${opVisit.patient.firstName} ${opVisit.patient.lastName}`,
                opVisitId,
                doctorName: `Dr. ${opVisit.doctor.firstName} ${opVisit.doctor.lastName}`,
                amount: finalAmount,
                status: 'PENDING',
                requestedBy: session.username
            }
        });

        // AUTO-MOVE station to BILLING (Wait for Payment)
        await prisma.oPVisit.update({
            where: { id: opVisitId },
            data: { currentStation: 'BILLING' }
        });

        return NextResponse.json({ success: true, data: { order: newOrder, paymentRequest } });
    } catch (error) {
        console.error('Error creating diagnostic order:', error);
        return NextResponse.json({ success: false, error: 'Failed to create diagnostic order' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
