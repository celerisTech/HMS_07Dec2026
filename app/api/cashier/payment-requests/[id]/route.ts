import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';

async function _hms_GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const paymentRequest = await prisma.cashierPaymentRequest.findUnique({
            where: { id: params.id },
        });

        if (!paymentRequest) {
            return NextResponse.json({ success: false, error: 'Payment request not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: paymentRequest });
    } catch (error) {
        console.error('Error fetching payment request:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch payment request' }, { status: 500 });
    }
}

async function _hms_PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { amount, paymentMode, registrationFee, notes, type: requestType } = body;

        const updateData: any = {};
        if (amount !== undefined) updateData.amount = parseFloat(amount.toString());
        if (paymentMode !== undefined) updateData.paymentMode = paymentMode;
        if (registrationFee !== undefined) updateData.registrationFee = registrationFee ? parseFloat(registrationFee.toString()) : null;
        if (notes !== undefined) updateData.notes = notes;
        if (requestType !== undefined) updateData.requestType = requestType;

        const updatedRequest = await prisma.cashierPaymentRequest.update({
            where: { id: params.id },
            data: updateData,
        });

        return NextResponse.json({ success: true, data: updatedRequest });
    } catch (error) {
        console.error('Error updating payment request:', error);
        return NextResponse.json({ success: false, error: 'Failed to update payment request' }, { status: 500 });
    }
}

async function _hms_DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        await prisma.cashierPaymentRequest.delete({
            where: { id: params.id },
        });

        return NextResponse.json({ success: true, message: 'Payment request deleted successfully' });
    } catch (error) {
        console.error('Error deleting payment request:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete payment request' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
