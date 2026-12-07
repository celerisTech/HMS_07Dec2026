import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';

async function _hms_GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date');
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');
        const search = searchParams.get('search')?.toLowerCase();

        let dateFilter: any = {};
        let targetDateDisplay = new Date();

        if (dateParam) {
            const date = new Date(dateParam);
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            dateFilter = { gte: startOfDay, lte: endOfDay };
            targetDateDisplay = date;
        } else if (startDateParam || endDateParam) {
            dateFilter = {};
            if (startDateParam) dateFilter.gte = new Date(startDateParam);
            if (endDateParam) {
                const end = new Date(endDateParam);
                end.setHours(23, 59, 59, 999);
                dateFilter.lte = end;
            }
        } else {
            // Default to today
            const now = new Date();
            const start = new Date(now);
            start.setHours(0, 0, 0, 0);
            const end = new Date(now);
            end.setHours(23, 59, 59, 999);
            dateFilter = { gte: start, lte: end };
        }

        // 1 & 2. Concurrently fetch Payment Requests & Assets to eliminate serial remote roundtrips [Phase 8]
        const where: any = {
            createdAt: dateFilter,
            OR: search ? [
                { patientName: { contains: search } },
                { requestNumber: { contains: search } },
                { ledgerName: { contains: search } }
            ] : undefined
        };

        const [requests, assets] = await Promise.all([
            prisma.cashierPaymentRequest.findMany({ where }),
            prisma.asset.findMany({
                where: {
                    createdAt: dateFilter,
                    OR: search ? [
                        { name: { contains: search } },
                        { assetCode: { contains: search } },
                        { supplier: { name: { contains: search } } }
                    ] : undefined
                },
                include: { supplier: true }
            })
        ]);

        // 3. Map OP Visit Tokens
        const opVisitIds = requests.map(r => r.opVisitId).filter(Boolean) as string[];
        const opVisits = opVisitIds.length > 0 ? await prisma.oPVisit.findMany({
            where: { id: { in: opVisitIds } },
            select: { id: true, tokenNumber: true }
        }) : [];
        const visitMap = new Map(opVisits.map(v => [v.id, v.tokenNumber]));

        const requestsWithToken = requests.map(req => ({
            ...req,
            tokenNumber: req.opVisitId ? visitMap.get(req.opVisitId) : null
        }));

        // 4. Calculate Totals and Detailed Breakdown
        const breakdown: any = {
            'NEW_PATIENT': { cash: 0, upi: 0, total: 0 },
            'CONSULTATION': { cash: 0, upi: 0, total: 0 },
            'DIAGNOSTIC': { cash: 0, upi: 0, total: 0 },
            'MEDICATION': { cash: 0, upi: 0, total: 0 },
            'ADMISSION_ADVANCE': { cash: 0, upi: 0, total: 0 },
            'IP_BILL': { cash: 0, upi: 0, total: 0 },
            'ASSET_PURCHASE': { cash: 0, upi: 0, total: 0 },
            'ASSET_AMC': { cash: 0, upi: 0, total: 0 },
            'ASSET_MAINTENANCE': { cash: 0, upi: 0, total: 0 }
        };

        let totalCash = 0;
        let totalUPI = 0;

        // Process Real Requests
        requests.forEach(req => {
            const amount = Number(req.amount);
            if (req.status === 'PAID' || req.status === 'COMPLETED') {
                const method = (req.paymentMode || 'CASH') as 'CASH' | 'UPI';
                const type = req.requestType;

                if (method === 'CASH') totalCash += amount;
                else if (method === 'UPI') totalUPI += amount;

                // Normalize: IP_FINAL_BILL is stored by send-to-cashier API,
                // but the breakdown uses the key 'IP_BILL'. Map them together.
                const normalizedType = type === 'IP_FINAL_BILL' ? 'IP_BILL' : type;
                if (breakdown[normalizedType]) {
                    if (method === 'CASH') breakdown[normalizedType].cash += amount;
                    else if (method === 'UPI') breakdown[normalizedType].upi += amount;
                    breakdown[normalizedType].total += amount;
                }
            }
        });

        const virtualRequests: any[] = [];

        // Process Virtual Assets (Expenses)
        assets.forEach(asset => {
            if (asset.purchaseCost) {
                const amount = Number(asset.purchaseCost);
                breakdown.ASSET_PURCHASE.cash += amount;
                breakdown.ASSET_PURCHASE.total += amount;

                virtualRequests.push({
                    id: `V-PUR-${asset.id}`,
                    requestNumber: `EXP-PUR-${asset.assetCode || 'NA'}`,
                    requestType: 'ASSET_PURCHASE',
                    amount: amount,
                    status: 'PAID',
                    paymentMode: 'CASH',
                    ledgerName: asset.supplier?.name || 'Unknown Supplier',
                    patientName: null,
                    patientId: null,
                    notes: `Purchase of ${asset.name}`,
                    createdAt: asset.createdAt,
                    updatedAt: asset.updatedAt,
                    tokenNumber: null
                });
            }
            if (asset.amcCost) {
                const amount = Number(asset.amcCost);
                breakdown.ASSET_AMC.cash += amount;
                breakdown.ASSET_AMC.total += amount;

                virtualRequests.push({
                    id: `V-AMC-${asset.id}`,
                    requestNumber: `EXP-AMC-${asset.assetCode || 'NA'}`,
                    requestType: 'ASSET_AMC',
                    amount: amount,
                    status: 'PAID',
                    paymentMode: 'CASH',
                    ledgerName: asset.supplier?.name || asset.amcVendor || 'Unknown Vendor',
                    patientName: null,
                    patientId: null,
                    notes: `AMC for ${asset.name}`,
                    createdAt: asset.amcStartDate || asset.createdAt,
                    updatedAt: asset.updatedAt,
                    tokenNumber: null
                });
            }
        });

        // Combine and sort
        const combinedRequests = [...requestsWithToken, ...virtualRequests].sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        return NextResponse.json({
            success: true,
            data: {
                date: targetDateDisplay.toISOString(),
                summary: {
                    grandTotal: totalCash + totalUPI,
                    totalCash,
                    totalUPI
                },
                breakdown,
                requests: combinedRequests
            }
        });

    } catch (error) {
        console.error('Error fetching daily summary:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch daily summary' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
