import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { invalidateDiagnosticsCache } from '@/app/api/diagnostics/cache';
import { invalidateInvestigationQueueCache } from '@/app/api/billing/investigations/cache';
import { ipServerCache } from '@/lib/services/ip-cache.service';

const LOCKED_ITEM_STATUSES = new Set(['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS']);
const LOCKED_ORDER_STATUSES = new Set(['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS']);

function normalizeTestKey(val: string | null | undefined): string {
    return String(val || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .trim();
}

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        console.log(`[IP Diagnostics] Fetching orders for admission: ${params.id}`);
        const adm = await prisma.admission.findUnique({ where: { id: params.id }, select: { patientId: true } });
        const orders = await prisma.diagnosticOrder.findMany({
            where: adm?.patientId ? { OR: [{ admissionId: params.id }, { patientId: adm.patientId, status: { not: 'CANCELLED' } }] } : { admissionId: params.id },
            include: {
                items: true,
                doctor: true
            },
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(orders);
    } catch (error: any) {
        console.error('Error fetching IP diagnostics:', error.message || error);
        return NextResponse.json({
            error: 'Failed to fetch diagnostics',
            details: error.message
        }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { patientId, doctorId, items, notes } = body;

        console.log(`[IP Diagnostics] Placing order for admission: ${params.id}`, { patientId, doctorId, itemCount: items?.length });

        if (!items || !Array.isArray(items)) {
            return NextResponse.json({ error: 'Invalid items data' }, { status: 400 });
        }

        const admission = await prisma.admission.findUnique({
            where: { id: params.id },
            include: { patient: true, doctor: true }
        });

        if (!admission) {
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        // Use provided IDs or fall back to admission defaults
        const finalPatientId = patientId || admission.patientId;
        const finalDoctorId = doctorId || admission.doctorId;

        if (!finalDoctorId) {
            return NextResponse.json({ error: 'No attending doctor assigned to this admission' }, { status: 400 });
        }

        // Fetch dynamic prices from the Master table via raw SQL
        let priceMap = new Map<string, number>();
        let categoryMap = new Map<string, number>();
        try {
            const testMaster = await prisma.$queryRawUnsafe('SELECT testName, category, price FROM diagnostic_tests');
            if (testMaster && Array.isArray(testMaster)) {
                testMaster.forEach((t: any) => {
                    const price = Number(t.price);
                    priceMap.set(t.testName, price);
                    if (!categoryMap.has(t.category)) {
                        categoryMap.set(t.category, price);
                    }
                });
            }
        } catch (e) {
            console.warn('Could not load diagnostic pricing master:', e);
        }

        let calculatedTotal = 0;
        const itemsWithPrices = items.map((item: any) => {
            const cost = priceMap.get(item.bodyPart) || priceMap.get(item.scanType) || categoryMap.get(item.scanType) || item.cost || 0;
            calculatedTotal += cost;
            return {
                bodyPart: item.bodyPart || 'General',
                scanType: item.scanType || 'Generic',
                cost: cost,
                status: 'PENDING'
            };
        });

        const order = await prisma.diagnosticOrder.create({
            data: {
                admissionId: params.id,
                patientId: finalPatientId,
                doctorId: finalDoctorId,
                notes: notes || '',
                status: 'PENDING_PAYMENT',
                items: {
                    create: itemsWithPrices
                }
            },
            include: {
                items: true
            }
        });

        invalidateDiagnosticsCache();
        invalidateInvestigationQueueCache();
        ipServerCache.invalidateAllAdmissionData(params.id);

        return NextResponse.json({
            order,
            message: 'Diagnostic order created and approved for technician fulfillment'
        });
    } catch (error: any) {
        console.error('Error creating IP diagnostic order:', error.message || error);
        return NextResponse.json({
            error: 'Failed to create diagnostic order',
            details: error.message
        }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const url = new URL(request.url);
        let body: any = {};
        try {
            body = await request.json();
        } catch {}

        const rawItemIds: string[] = Array.isArray(body?.itemIds)
            ? body.itemIds.filter((x: any) => typeof x === 'string' && x.trim())
            : (body?.itemId ? [String(body.itemId)] : (url.searchParams.get('itemId') ? [url.searchParams.get('itemId')!] : []));
        const testName = String(body?.testName || url.searchParams.get('testName') || '').trim();

        if (rawItemIds.length === 0 && !testName) {
            return NextResponse.json({ success: false, error: 'Missing itemId or testName to delete' }, { status: 400 });
        }

        const admission = await prisma.admission.findUnique({
            where: { id: params.id },
            select: { id: true, patientId: true }
        });

        if (!admission) {
            return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
        }

        const candidateOrders = await prisma.diagnosticOrder.findMany({
            where: {
                status: { not: 'CANCELLED' },
                OR: [
                    { admissionId: params.id },
                    { patientId: admission.patientId }
                ]
            },
            include: {
                items: true
            },
            orderBy: { createdAt: 'desc' }
        });

        const itemIdSet = new Set(rawItemIds);
        const targetKey = normalizeTestKey(testName);

        let matchedItems: Array<{ item: any; order: any }> = [];

        if (itemIdSet.size > 0) {
            for (const order of candidateOrders) {
                for (const item of (order.items || [])) {
                    if (item.status !== 'CANCELLED' && itemIdSet.has(item.id)) {
                        matchedItems.push({ item, order });
                    }
                }
            }
        }

        if (matchedItems.length === 0 && targetKey) {
            // Prefer orders tied to this admission first
            const admissionMatches: Array<{ item: any; order: any }> = [];
            const patientMatches: Array<{ item: any; order: any }> = [];

            for (const order of candidateOrders) {
                for (const item of (order.items || [])) {
                    if (item.status === 'CANCELLED') continue;
                    const itemDisplayName = (item.bodyPart && item.bodyPart !== 'N/A' ? item.bodyPart : item.scanType) || '';
                    if (normalizeTestKey(itemDisplayName) === targetKey || normalizeTestKey(item.bodyPart) === targetKey || normalizeTestKey(item.scanType) === targetKey) {
                        if (order.admissionId === params.id) {
                            admissionMatches.push({ item, order });
                        } else {
                            patientMatches.push({ item, order });
                        }
                    }
                }
            }

            matchedItems = admissionMatches.length > 0 ? admissionMatches : patientMatches;
        }

        // Check if any matched item is already billed, paid, in progress, or completed
        const lockedMatch = matchedItems.find(({ item, order }) => {
            const itemStatus = String(item.status || '').toUpperCase();
            const orderStatus = String(order.status || '').toUpperCase();
            return LOCKED_ITEM_STATUSES.has(itemStatus) || LOCKED_ORDER_STATUSES.has(orderStatus);
        });

        if (lockedMatch) {
            const lockedName = (lockedMatch.item.bodyPart && lockedMatch.item.bodyPart !== 'N/A'
                ? lockedMatch.item.bodyPart
                : lockedMatch.item.scanType) || testName || 'Investigation';
            return NextResponse.json(
                {
                    success: false,
                    billed: true,
                    error: `Cannot delete "${lockedName}" because it is already billed or processed (${lockedMatch.item.status || lockedMatch.order.status}).`
                },
                { status: 409 }
            );
        }

        if (matchedItems.length === 0) {
            return NextResponse.json({ success: true, deletedCount: 0, message: 'No pending database records found for this test' });
        }

        const deletableIds = matchedItems.map(m => m.item.id);
        const affectedOrderMap = new Map<string, any>();
        matchedItems.forEach(({ order }) => affectedOrderMap.set(order.id, order));

        await prisma.$transaction(async (tx) => {
            await tx.diagnosticOrderItem.deleteMany({
                where: { id: { in: deletableIds } }
            });

            for (const [orderId, order] of Array.from(affectedOrderMap.entries())) {
                const remainingItems = await tx.diagnosticOrderItem.findMany({
                    where: { orderId, status: { not: 'CANCELLED' } },
                    select: { id: true, status: true }
                });

                if (remainingItems.length === 0) {
                    await tx.diagnosticOrder.delete({
                        where: { id: orderId }
                    });

                    // If this order originated from an OP visit and no active diagnostic orders remain there, cancel pending diagnostic cashier requests
                    if (order.opVisitId) {
                        const otherOpOrdersCount = await tx.diagnosticOrder.count({
                            where: {
                                opVisitId: order.opVisitId,
                                status: { not: 'CANCELLED' }
                            }
                        });
                        if (otherOpOrdersCount === 0) {
                            await tx.cashierPaymentRequest.updateMany({
                                where: {
                                    opVisitId: order.opVisitId,
                                    requestType: 'DIAGNOSTIC',
                                    status: 'PENDING'
                                },
                                data: {
                                    status: 'CANCELLED',
                                    notes: 'Cancelled because diagnostic test was removed from Care Plan'
                                }
                            });
                        }
                    }
                } else {
                    const unbilledRemaining = remainingItems.filter(it => String(it.status || '').toUpperCase() !== 'BILLED').length;
                    const billedRemaining = remainingItems.filter(it => String(it.status || '').toUpperCase() === 'BILLED').length;
                    if (unbilledRemaining === 0 && billedRemaining > 0) {
                        await tx.diagnosticOrder.update({
                            where: { id: orderId },
                            data: { status: 'BILLED' }
                        });
                    }
                }
            }
        });

        invalidateDiagnosticsCache();
        invalidateInvestigationQueueCache();
        ipServerCache.invalidateAllAdmissionData(params.id);

        return NextResponse.json({
            success: true,
            deletedCount: deletableIds.length,
            message: `Deleted ${deletableIds.length} investigation item(s) from database and queues`
        });
    } catch (error: any) {
        console.error('Error deleting IP diagnostic order item:', error?.message || error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete diagnostic investigation', details: error?.message },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
