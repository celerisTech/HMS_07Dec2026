import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { invalidateDiagnosticsCache } from '../cache';
import { invalidateInvestigationQueueCache } from '../../billing/investigations/cache';

async function _hms_GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const item = await prisma.diagnosticOrderItem.findUnique({
            where: { id: params.id },
            select: {
                id: true,
                orderId: true,
                bodyPart: true,
                scanType: true,
                cost: true,
                status: true,
                result: true,
                attachmentUrl: true,
                createdAt: true,
                updatedAt: true,
            }
        });

        if (!item) {
            return NextResponse.json({ success: false, error: 'Item not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: item });
    } catch (error) {
        console.error('Error fetching diagnostic item details:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch diagnostic item' }, { status: 500 });
    }
}

async function _hms_PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { status, result, attachmentUrl } = body;

        const updateData: any = {};
        if (status) updateData.status = status;
        if (result !== undefined) updateData.result = result;
        if (attachmentUrl !== undefined) {
            updateData.attachmentUrl = attachmentUrl;
            // Also keep hasAttachment column in sync
            try {
                const hasAttachVal = !!(attachmentUrl && attachmentUrl.trim().length > 0);
                await prisma.$executeRawUnsafe(
                    'UPDATE diagnostic_order_items SET hasAttachment = ? WHERE id = ?',
                    hasAttachVal ? 1 : 0,
                    params.id
                );
            } catch {}
        }

        const updatedItem = await prisma.diagnosticOrderItem.update({
            where: { id: params.id },
            data: updateData
        });

        invalidateDiagnosticsCache();

        // Check if all items for this order are completed
        const orderId = updatedItem.orderId;
        const allItems = await prisma.diagnosticOrderItem.findMany({
            where: { orderId: orderId }
        });

        const allCompleted = allItems.every(item => item.status === 'COMPLETED');
        if (allCompleted) {
            const order = await prisma.diagnosticOrder.update({
                where: { id: orderId },
                data: { status: 'COMPLETED' }
            });

            // Auto-advance visit station if ALL orders for this visit are done
            if (order.opVisitId) {
                try {
                    const visitOrders = await prisma.diagnosticOrder.findMany({
                        where: { opVisitId: order.opVisitId },
                        include: { items: true }
                    });

                    const allVisitItemsDone = visitOrders.every(vOrder => 
                        vOrder.items.every(item => item.status === 'COMPLETED')
                    );

                    if (allVisitItemsDone) {
                        await prisma.oPVisit.update({
                            where: { id: order.opVisitId },
                            data: { currentStation: 'CONSULTATION' }
                        });
                    }
                } catch (stationErr) {
                    console.error('Error auto-advancing visit station to CONSULTATION:', stationErr);
                }
            }
        }

        return NextResponse.json({ success: true, data: updatedItem });
    } catch (error) {
        console.error('Error updating diagnostic item:', error);
        return NextResponse.json({ success: false, error: 'Failed to update diagnostic item' }, { status: 500 });
    }
}

async function _hms_DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const existing = await prisma.diagnosticOrderItem.findUnique({
            where: { id: params.id },
            select: { id: true, orderId: true }
        });

        if (!existing) {
            return NextResponse.json({ success: false, error: 'Diagnostic item not found' }, { status: 404 });
        }

        await prisma.$transaction(async (tx) => {
            await tx.diagnosticOrderItem.delete({
                where: { id: params.id }
            });

            if (existing.orderId) {
                const remainingCount = await tx.diagnosticOrderItem.count({
                    where: { orderId: existing.orderId }
                });
                if (remainingCount === 0) {
                    await tx.diagnosticOrder.delete({
                        where: { id: existing.orderId }
                    });
                }
            }
        });

        invalidateDiagnosticsCache();
        invalidateInvestigationQueueCache();

        return NextResponse.json({ success: true, message: 'Diagnostic item deleted' });
    } catch (error) {
        console.error('Error deleting diagnostic item:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete diagnostic item' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'LAB_SERVICE', 'LAB_TECHNICIAN', 'LAB_BLOOD_TEST', 'LAB_XRAY', 'LAB_CT_SCAN', 'LAB_MRI', 'LAB_ULTRASOUND', 'LAB_URINE_TEST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'LAB_SERVICE', 'LAB_TECHNICIAN', 'LAB_BLOOD_TEST', 'LAB_XRAY', 'LAB_CT_SCAN', 'LAB_MRI', 'LAB_ULTRASOUND', 'LAB_URINE_TEST']);
