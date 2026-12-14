import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, parseHospitalDate } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date');
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');
        const search = searchParams.get('search')?.trim();
        const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '250', 10) || 250));
        const forceFresh = searchParams.get('fresh') === 'true';
        const hospitalTz = await getServerHospitalTimezone();
        const cacheKey = `cashier:summary:${hospitalTz}:${dateParam || ''}:${startDateParam || ''}:${endDateParam || ''}:${search || ''}:${limit}`;

        const payload = await serverCache.getOrSet(cacheKey, async () => {
            let dateFilter: any = {};
            let targetDateDisplay = new Date();

            if (dateParam) {
                const range = getHospitalDayRange(dateParam, hospitalTz);
                dateFilter = { gte: range.start, lte: range.end };
                targetDateDisplay = range.start;
            } else if (startDateParam || endDateParam) {
                dateFilter = {};
                if (startDateParam) dateFilter.gte = parseHospitalDate(startDateParam, hospitalTz)!;
                if (endDateParam) {
                    dateFilter.lte = getHospitalDayRange(endDateParam, hospitalTz).end;
                }
            } else {
                const range = getHospitalDayRange(new Date(), hospitalTz);
                dateFilter = { gte: range.start, lte: range.end };
            }

            const where: any = {
                createdAt: dateFilter,
                ...(search ? {
                    OR: [
                        { patientName: { startsWith: search } },
                        { requestNumber: { startsWith: search } },
                        { ledgerName: { startsWith: search } }
                    ]
                } : {})
            };

            // Use SQL groupBy for exact financial aggregates + bounded findMany for ledger display
            const [groupedTotals, requests, assets] = await Promise.all([
                prisma.cashierPaymentRequest.groupBy({
                    by: ['requestType', 'paymentMode'],
                    where: {
                        ...where,
                        status: { in: ['PAID', 'COMPLETED'] },
                    },
                    _sum: { amount: true },
                }),
                prisma.cashierPaymentRequest.findMany({
                    where,
                    take: limit,
                    orderBy: { createdAt: 'desc' },
                    select: {
                        id: true,
                        requestNumber: true,
                        requestType: true,
                        patientId: true,
                        patientName: true,
                        opVisitId: true,
                        admissionId: true,
                        doctorName: true,
                        amount: true,
                        paymentMode: true,
                        status: true,
                        requestedBy: true,
                        confirmedBy: true,
                        confirmedAt: true,
                        invoiceNumber: true,
                        notes: true,
                        registrationFee: true,
                        ledgerName: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                }),
                prisma.asset.findMany({
                    where: {
                        createdAt: dateFilter,
                        ...(search ? {
                            OR: [
                                { name: { startsWith: search } },
                                { assetCode: { startsWith: search } },
                                { supplier: { name: { startsWith: search } } }
                            ]
                        } : {})
                    },
                    take: 200,
                    select: {
                        id: true,
                        assetCode: true,
                        name: true,
                        purchaseCost: true,
                        amcCost: true,
                        amcVendor: true,
                        amcStartDate: true,
                        createdAt: true,
                        updatedAt: true,
                        supplier: { select: { name: true } },
                    },
                }),
            ]);

            const opVisitIds = Array.from(new Set(requests.map(r => r.opVisitId).filter(Boolean) as string[]));
            const opVisits = opVisitIds.length > 0 ? await prisma.oPVisit.findMany({
                where: { id: { in: opVisitIds } },
                select: { id: true, tokenNumber: true }
            }) : [];
            const visitMap = new Map(opVisits.map(v => [v.id, v.tokenNumber]));

            const requestsWithToken = requests.map(req => ({
                ...req,
                tokenNumber: req.opVisitId ? visitMap.get(req.opVisitId) : null
            }));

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

            groupedTotals.forEach((row) => {
                const amount = Number(row._sum.amount || 0);
                const method = (row.paymentMode || 'CASH') as 'CASH' | 'UPI';
                if (row.requestType === 'DOCTOR_CHANGE_REFUND') {
                    if (method === 'CASH') totalCash -= amount;
                    else if (method === 'UPI') totalUPI -= amount;
                    if (method === 'CASH') breakdown['CONSULTATION'].cash -= amount;
                    else if (method === 'UPI') breakdown['CONSULTATION'].upi -= amount;
                    breakdown['CONSULTATION'].total -= amount;
                    return;
                }
                if (method === 'CASH') totalCash += amount;
                else if (method === 'UPI') totalUPI += amount;

                const normalizedType = row.requestType === 'IP_FINAL_BILL'
                    ? 'IP_BILL'
                    : row.requestType === 'DOCTOR_CHANGE_EXTRA'
                        ? 'CONSULTATION'
                        : row.requestType;
                if (breakdown[normalizedType]) {
                    if (method === 'CASH') breakdown[normalizedType].cash += amount;
                    else if (method === 'UPI') breakdown[normalizedType].upi += amount;
                    breakdown[normalizedType].total += amount;
                }
            });

            const virtualRequests: any[] = [];
            assets.forEach(asset => {
                if (asset.purchaseCost) {
                    const amount = Number(asset.purchaseCost);
                    breakdown.ASSET_PURCHASE.cash += amount;
                    breakdown.ASSET_PURCHASE.total += amount;

                    virtualRequests.push({
                        id: `V-PUR-${asset.id}`,
                        requestNumber: `EXP-PUR-${asset.assetCode || 'NA'}`,
                        requestType: 'ASSET_PURCHASE',
                        amount,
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
                        amount,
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

            const combinedRequests = [...requestsWithToken, ...virtualRequests].sort((a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );

            return {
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
            };
        }, { freshTtlMs: 15_000, staleTtlMs: 120_000, forceFresh });

        return NextResponse.json(payload);
    } catch (error) {
        console.error('Error fetching daily summary:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch daily summary' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
