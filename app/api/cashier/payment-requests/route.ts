import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { generatePaymentRequestNumber } from '@/lib/utils/cashier';

async function _hms_GET(request: NextRequest) {
    try {
        const user = (request as AuthenticatedRequest).user;
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const searchParams = request.nextUrl.searchParams;
        const status = searchParams.get('status') || 'PENDING';
        const type = searchParams.get('type');
        const admissionId = searchParams.get('admissionId');
        const patientId = searchParams.get('patientId');
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');
        const exactDate = searchParams.get('date');
        const search = searchParams.get('search')?.trim();
        const limitParam = parseInt(searchParams.get('limit') || '200', 10);
        const take = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 200;

        const where: any = {};
        const andConditions: any[] = [];

        if (status !== 'ALL') {
            where.status = status;
        }

        if (type) {
            if (type === 'NEW_PATIENT') {
                andConditions.push({
                    OR: [
                        { requestType: 'NEW_PATIENT' },
                        { registrationFee: { gt: 0 } }
                    ]
                });
            } else if (type.includes(',')) {
                where.requestType = { in: type.split(',') };
            } else {
                where.requestType = type;
            }
        }

        if (admissionId) {
            where.admissionId = admissionId;
        }
        if (patientId) {
            where.patientId = patientId;
        }

        if (exactDate) {
            const startOfDay = new Date(exactDate);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(exactDate);
            endOfDay.setHours(23, 59, 59, 999);
            where.createdAt = {
                gte: startOfDay,
                lte: endOfDay
            };
        } else if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) {
                const start = new Date(startDate);
                start.setHours(0, 0, 0, 0);
                where.createdAt.gte = start;
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }

        if (search) {
            andConditions.push({
                OR: [
                    { patientName: { startsWith: search } },
                    { requestNumber: { startsWith: search } },
                    { patientId: { startsWith: search } },
                    { ledgerName: { startsWith: search } }
                ]
            });
        }

        if (andConditions.length > 0) {
            where.AND = andConditions;
        }

        let requests = await prisma.cashierPaymentRequest.findMany({
            where,
            take,
            include: {
                admission: {
                    select: {
                        id: true,
                        roomNumber: true,
                        bedNumber: true,
                        status: true,
                    }
                },
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        // Virtual Assets Integration - Only if user is looking for assets/expenses or all types
        if ((status === 'ALL' || status === 'PAID') && (!type || type.includes('ASSET_PURCHASE') || type.includes('ASSET_AMC'))) {
            const assetWhere: any = {};

            // Apply same date filters to assets
            if (exactDate) {
                const startOfDay = new Date(exactDate);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(exactDate);
                endOfDay.setHours(23, 59, 59, 999);
                assetWhere.createdAt = { gte: startOfDay, lte: endOfDay };
            } else if (startDate || endDate) {
                assetWhere.createdAt = {};
                if (startDate) {
                    const start = new Date(startDate);
                    start.setHours(0, 0, 0, 0);
                    assetWhere.createdAt.gte = start;
                }
                if (endDate) {
                    const end = new Date(endDate);
                    end.setHours(23, 59, 59, 999);
                    assetWhere.createdAt.lte = end;
                }
            }

            if (search) {
                assetWhere.OR = [
                    { name: { startsWith: search } },
                    { assetCode: { startsWith: search } },
                    { supplier: { name: { startsWith: search } } }
                ];
            }

            const assets = await prisma.asset.findMany({
                where: assetWhere,
                take,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    assetCode: true,
                    name: true,
                    purchaseCost: true,
                    amcCost: true,
                    amcVendor: true,
                    amcStartDate: true,
                    supplierId: true,
                    createdAt: true,
                    updatedAt: true,
                    supplier: { select: { name: true } }
                }
            });

            const virtualRequests: any[] = [];
            assets.forEach(asset => {
                // Asset Purchase Expense
                if (asset.purchaseCost && (!type || type.includes('ASSET_PURCHASE'))) {
                    virtualRequests.push({
                        id: `V-PUR-${asset.id}`,
                        requestNumber: `EXP-PUR-${asset.assetCode}`,
                        requestType: 'ASSET_PURCHASE',
                        amount: Number(asset.purchaseCost),
                        status: 'PAID',
                        ledgerName: asset.supplier?.name || 'Unknown Supplier',
                        patientName: null,
                        patientId: null,
                        notes: `Purchase of ${asset.name}`,
                        createdAt: asset.createdAt,
                        updatedAt: asset.updatedAt,
                        assetId: asset.id,
                        supplierId: asset.supplierId
                    });
                }

                // Asset AMC Expense
                if (asset.amcCost && (!type || type.includes('ASSET_AMC'))) {
                    virtualRequests.push({
                        id: `V-AMC-${asset.id}`,
                        requestNumber: `EXP-AMC-${asset.assetCode}`,
                        requestType: 'ASSET_AMC',
                        amount: Number(asset.amcCost),
                        status: 'PAID',
                        ledgerName: asset.supplier?.name || asset.amcVendor || 'Unknown Vendor',
                        patientName: null,
                        patientId: null,
                        notes: `AMC for ${asset.name}`,
                        createdAt: asset.amcStartDate || asset.createdAt,
                        updatedAt: asset.updatedAt,
                        assetId: asset.id,
                        supplierId: asset.supplierId
                    });
                }
            });

            if (virtualRequests.length > 0) {
                requests = [...requests, ...virtualRequests]
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .slice(0, take);
            }
        }

        return NextResponse.json({ success: true, data: requests });
    } catch (error) {
        console.error('Error fetching payment requests:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch payment requests' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const user = (request as AuthenticatedRequest).user;
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { requestType, patientId, patientName, opVisitId, admissionId, doctorName, opVisitData, amount, invoiceNumber, ledgerName, supplierId, assetId } = body;

        if (!requestType || amount === undefined || amount === null || amount === '') {
            return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
        }

        // Generate Request Number
        const requestNumber = await generatePaymentRequestNumber(prisma);

        let finalAmount = parseFloat(amount.toString());
        let regFee = 0;
        let originalRegRequestId: string | null = null;
        let createdOpVisitId = opVisitId;

        // If it's a consultation, check if there's a pending registration fee for the patient
        if (requestType === 'CONSULTATION' && patientId) {
            // Create the OPVisit immediately so it shows in the "Billing" station on the dashboard
            if (opVisitData) {
                try {
                    const visitData = JSON.parse(opVisitData);

                    let startOfDay: Date;
                    let endOfDay: Date;
                    if (visitData.visitDate && typeof visitData.visitDate === 'string' && visitData.visitDate.includes('-')) {
                        const [y, m, d] = visitData.visitDate.split('-').map(Number);
                        startOfDay = new Date(y, m - 1, d, 0, 0, 0, 0);
                        endOfDay = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
                    } else {
                        startOfDay = new Date();
                        startOfDay.setHours(0, 0, 0, 0);
                        endOfDay = new Date(startOfDay);
                        endOfDay.setDate(endOfDay.getDate() + 1);
                    }

                    for (let attempt = 0; attempt < 3; attempt++) {
                        try {
                            const lastVisit = await prisma.oPVisit.findFirst({
                                where: {
                                    doctorId: visitData.doctorId,
                                    visitDate: {
                                        gte: startOfDay,
                                        lt: endOfDay,
                                    },
                                },
                                orderBy: { tokenNumber: 'desc' },
                                select: { tokenNumber: true },
                            });
                            const tokenNumber = lastVisit ? lastVisit.tokenNumber + 1 : 1;

                            const newVisit = await prisma.oPVisit.create({
                                data: {
                                    visitDate: startOfDay,
                                    tokenNumber,
                                    patientId: visitData.patientId,
                                    doctorId: visitData.doctorId,
                                    visitType: visitData.visitType || null,
                                    chiefComplaint: visitData.chiefComplaint || null,
                                    notes: visitData.notes || null,
                                    weight: visitData.weight || null,
                                    height: visitData.height || null,
                                    bloodPressure: visitData.bloodPressure || null,
                                    saturation: visitData.saturation || null,
                                    pulseRate: visitData.pulseRate || null,
                                    status: 'REGISTERED',
                                    currentStation: 'BILLING',
                                }
                            });
                            createdOpVisitId = newVisit.id;
                            break;
                        } catch (err: any) {
                            if (err?.code === 'P2002' && attempt < 2) continue;
                            throw err;
                        }
                    }
                } catch (e) {
                    console.error('Error creating pre-visit for billing:', e);
                }
            }

            const pendingRegFee = await prisma.cashierPaymentRequest.findFirst({
                where: {
                    patientId,
                    requestType: 'NEW_PATIENT',
                    status: 'PENDING'
                },
                select: { id: true, amount: true }
            });

            if (pendingRegFee) {
                regFee = parseFloat(pendingRegFee.amount.toString());
                finalAmount += regFee;
                originalRegRequestId = pendingRegFee.id;
            }
        }

        const createPayload: any = {
            requestNumber,
            requestType,
            patientId,
            patientName,
            opVisitId: createdOpVisitId,
            admissionId,
            doctorName,
            opVisitData,
            amount: finalAmount,
            status: 'PENDING',
            requestedBy: user.username,
            invoiceNumber,
            ledgerName,
            supplierId,
            assetId
        };

        if (regFee > 0) {
            createPayload.registrationFee = regFee;
            createPayload.notes = `Includes Registration Fee of ₹${regFee.toFixed(2)}`;
        }

        const newRequest = originalRegRequestId
            ? await prisma.$transaction(async (tx) => {
                const created = await tx.cashierPaymentRequest.create({ data: createPayload });
                await tx.cashierPaymentRequest.update({
                    where: { id: originalRegRequestId! },
                    data: {
                        status: 'MERGED',
                        notes: `Merged into Consultation Request ${requestNumber}`
                    }
                });
                return created;
            })
            : await prisma.cashierPaymentRequest.create({ data: createPayload });

        return NextResponse.json({ success: true, data: newRequest });
    } catch (error) {
        console.error('Error creating payment request:', error);
        return NextResponse.json({ success: false, error: 'Failed to create payment request' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
