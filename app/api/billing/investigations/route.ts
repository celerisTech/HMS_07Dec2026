import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import { getNextSequenceValue, peekNextSequenceValue } from '@/lib/services/sequence.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';
import { getCachedInvestigationQueue, setCachedInvestigationQueue, invalidateInvestigationQueueCache } from './cache';

interface DiagnosticItemSummary {
    id?: string;
    treatmentName?: string;
    testName?: string;
    name?: string;
    description?: string;
    bodyPart?: string;
    scanType?: string;
    cost?: number | string;
    price?: number | string;
    amount?: number | string;
    unitPrice?: number | string;
    quantity?: number | string;
    rate?: number | string;
    notes?: string;
    status?: string;
    isDoctorPrescribed?: boolean;
    isTreatment?: boolean;
    category?: string;
    paymentRequestId?: string;
}

interface AdmissionVisitStub {
    id: string;
    bedNumber?: string | null;
    roomNumber?: string | null;
}

const LEAN_DOCTOR_SELECT = {
    id: true,
    employeeCode: true,
    firstName: true,
    lastName: true,
    specialization: true,
    consultationFee: true,
} as const;

const LEAN_PATIENT_SELECT = {
    id: true,
    patientId: true,
    title: true,
    firstName: true,
    lastName: true,
    phone: true,
    gender: true,
    age: true,
    dateOfBirth: true,
    address: true,
    city: true,
} as const;

// Lean select for DiagnosticOrderItem to avoid transferring multi-megabyte Base64 attachmentUrl / result strings
const LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT = {
    id: true,
    orderId: true,
    bodyPart: true,
    scanType: true,
    cost: true,
    status: true,
    createdAt: true,
    updatedAt: true
} as const;

// Queue cache helpers imported from ./cache

// Helper to generate continuous sequential bill numbers across days:
// - Investigation & Treatment Billing: INV-00001, INV-00002, ...
// - IP Billing: IP000001, IP000002, ...
async function generateSequentialBillNumber(
    series: 'INV' | 'IP' = 'INV',
    peekOnly = false
): Promise<{ displayBillNo: string; fullBillNumber: string }> {
    const isIp = series === 'IP';
    const seqKey = isIp ? 'IP-BILL' : 'INV-BILL';
    const prefix = isIp ? 'IP' : 'INV-';
    const padLength = isIp ? 6 : 5;
    const pattern = isIp ? /^IP(\d+)$/ : /^INV-(\d+)$/;

    const seedFn = async () => {
        const recentBills = await prisma.bill.findMany({
            where: { billNumber: { startsWith: prefix } },
            select: { billNumber: true },
            orderBy: { createdAt: 'desc' },
            take: 100
        });
        let maxNum = 0;
        for (const b of recentBills) {
            const match = b.billNumber.match(pattern);
            if (match) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNum) maxNum = num;
            }
        }
        return maxNum;
    };

    const seqNumber = peekOnly
        ? await peekNextSequenceValue(seqKey, seedFn)
        : await getNextSequenceValue(seqKey, seedFn);

    const formatted = `${prefix}${String(seqNumber).padStart(padLength, '0')}`;

    return {
        displayBillNo: formatted,
        fullBillNumber: formatted
    };
}

// GET: Fetch patients with pending diagnostic orders, or fetch specific visit diagnostic details
async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const visitId = searchParams.get('visitId');
        const admissionId = searchParams.get('admissionId');
        const admissionSearch = searchParams.get('admissionSearch');
        const _patientId = searchParams.get('patientId');
        void _patientId;
        const billNo = searchParams.get('billNo');
        const report = searchParams.get('report');
        const billSeriesParam = searchParams.get('billSeries')?.toUpperCase();
        const includeAllActiveIPParam = searchParams.get('includeAllActiveIP') === 'true';
        const activeBillSeries: 'INV' | 'IP' = (billSeriesParam === 'IP' || (includeAllActiveIPParam && billSeriesParam !== 'INV')) ? 'IP' : 'INV';

        // 0. If report=true: Fetch billed investigation/treatment bills filtered by date range
        if (report === 'true') {
            const fromDateStr = searchParams.get('fromDate');
            const toDateStr = searchParams.get('toDate');
            const typeFilter = searchParams.get('patientType');

            const hospitalTz = await getServerHospitalTimezone();
            const startDt = getHospitalDayRange(fromDateStr || new Date(), hospitalTz).start;
            const endDt = getHospitalDayRange(toDateStr || new Date(), hospitalTz).end;

            const whereClause: any = {
                billDate: {
                    gte: startDt,
                    lte: endDt,
                },
                billNumber: {
                    startsWith: 'INV-',
                },
            };

            if (typeFilter === 'OP' || typeFilter === 'IP') {
                whereClause.billType = typeFilter;
            }

            const bills = await prisma.bill.findMany({
                where: whereClause,
                include: {
                    items: {
                        select: {
                            id: true,
                            description: true,
                            quantity: true,
                            unitPrice: true,
                            amount: true,
                            paymentMode: true,
                        },
                    },
                    patient: {
                        select: {
                            id: true,
                            patientId: true,
                            firstName: true,
                            lastName: true,
                            phone: true,
                            gender: true,
                            age: true,
                            dateOfBirth: true,
                            address: true,
                            city: true,
                        },
                    },
                    opVisit: {
                        select: {
                            id: true,
                            tokenNumber: true,
                            doctor: {
                                select: {
                                    firstName: true,
                                    lastName: true,
                                    specialization: true,
                                },
                            },
                        },
                    },
                    admission: {
                        select: {
                            id: true,
                            doctor: {
                                select: {
                                    firstName: true,
                                    lastName: true,
                                    specialization: true,
                                },
                            },
                        },
                    },
                    payments: {
                        select: {
                            paymentMode: true,
                            amount: true,
                            paymentId: true,
                            paymentDate: true,
                        },
                    },
                },
                orderBy: {
                    billDate: 'desc',
                },
                take: 500,
            });

            const formatted = bills.map((b) => {
                const isNewFormat = /^INV-\d+$/.test(b.billNumber) || /^IP\d+$/.test(b.billNumber);
                let displayBillNo = b.billNumber;
                if (!isNewFormat) {
                    const parts = b.billNumber.split('-');
                    const lastPart = parts[parts.length - 1];
                    const parsedNum = parseInt(lastPart, 10);
                    displayBillNo = !isNaN(parsedNum) ? String(parsedNum) : b.billNumber;
                }

                return {
                    id: b.id,
                    billNumber: b.billNumber,
                    displayBillNo,
                    billType: b.billType,
                    billDate: b.billDate,
                    subtotal: Number(b.subtotal),
                    discountAmount: Number(b.discountAmount),
                    discountPercent: b.discountPercent ? Number(b.discountPercent) : 0,
                    netAmount: Number(b.netAmount),
                    paymentStatus: b.paymentStatus,
                    paymentMode: b.paymentMode,
                    patient: b.patient,
                    opVisit: b.opVisit,
                    admission: b.admission,
                    items: b.items.map((it) => ({
                        id: it.id,
                        description: it.description,
                        quantity: it.quantity,
                        unitPrice: Number(it.unitPrice),
                        amount: Number(it.amount),
                        paymentMode: it.paymentMode,
                    })),
                    payments: b.payments.map((p) => ({
                        paymentMode: p.paymentMode,
                        amount: Number(p.amount),
                        transactionRef: p.paymentId,
                        paymentDate: p.paymentDate,
                    })),
                };
            });

            return NextResponse.json({
                success: true,
                data: formatted,
            });
        }

        // 1. If billNo is provided: Lookup finished bill for viewing and reprinting (Image 3)
        if (billNo) {
            const cleaned = billNo.trim();
            const isNumeric = !isNaN(Number(cleaned)) && cleaned !== '';
            const padded4 = isNumeric ? cleaned.padStart(4, '0') : cleaned;
            const invCandidate = isNumeric ? `INV-${cleaned.padStart(5, '0')}` : cleaned.toUpperCase();
            const ipCandidate = isNumeric ? `IP${cleaned.padStart(6, '0')}` : cleaned.toUpperCase();

            const bill = await prisma.bill.findFirst({
                where: {
                    OR: [
                        { billNumber: cleaned },
                        { billNumber: invCandidate },
                        { billNumber: ipCandidate },
                        { billNumber: { endsWith: `-${padded4}` } },
                        { billNumber: { endsWith: `-${cleaned}` } }
                    ]
                },
                include: {
                    items: true,
                    patient: { select: LEAN_PATIENT_SELECT },
                    opVisit: {
                        include: {
                            doctor: { select: LEAN_DOCTOR_SELECT },
                            patient: { select: LEAN_PATIENT_SELECT },
                            paymentRequests: true
                        }
                    },
                    admission: {
                        include: {
                            doctor: { select: LEAN_DOCTOR_SELECT },
                            patient: { select: LEAN_PATIENT_SELECT }
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            });

            if (bill) {
                const pat = bill.patient || bill.admission?.patient || bill.opVisit?.patient;
                const doc = bill.admission?.doctor || bill.opVisit?.doctor;
                const isNewSeries = /^INV-\d+$/.test(bill.billNumber) || /^IP\d+$/.test(bill.billNumber);
                const displayNo = isNewSeries
                    ? bill.billNumber
                    : (bill.billNumber.includes('-')
                        ? bill.billNumber.split('-').pop()?.replace(/^0+/, '') || bill.billNumber
                        : bill.billNumber);
                const isIpBill = bill.billType === 'IP' || Boolean(bill.admissionId);

                return NextResponse.json({
                    success: true,
                    data: {
                        bill,
                        displayBillNo: displayNo || cleaned,
                        fullBillNumber: bill.billNumber,
                        visit: bill.admission ? {
                            id: bill.admission.id,
                            tokenNumber: bill.admission.bedNumber ? `Bed ${bill.admission.bedNumber}` : (bill.admission.roomNumber ? `Room ${bill.admission.roomNumber}` : 'IP'),
                            visitDate: bill.billDate,
                            patient: pat,
                            doctor: doc
                        } : (bill.opVisit || {
                            id: bill.opVisitId || bill.id,
                            tokenNumber: (bill as unknown as { opVisit?: { tokenNumber?: number } }).opVisit?.tokenNumber || 1,
                            visitDate: bill.billDate,
                            patient: pat,
                            doctor: doc
                        }),
                        billData: {
                            billNo: displayNo || cleaned,
                            billTitle: isIpBill ? 'IP Investigation Bill' : 'OP Bill',
                            amountReceivable: Number(bill.netAmount || bill.totalAmount),
                            amountReceived: Number(bill.netAmount || bill.totalAmount),
                            discountPercent: Number(bill.discountPercent || 0),
                            discountAmount: Number(bill.discountAmount || 0),
                            refBy: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Hospital',
                            cashierName: bill.createdBy || 'Cashier',
                            splits: [
                                {
                                    paymentMode: String(bill.paymentMode || 'Cash'),
                                    amount: Number(bill.netAmount || bill.totalAmount),
                                    reference: null
                                }
                            ],
                            items: bill.items.map(it => ({
                                name: it.description,
                                quantity: it.quantity || 1,
                                price: Number(it.unitPrice || it.amount),
                                taxPercent: 0,
                                discountPercent: Number(bill.discountPercent || 0),
                                discountAmount: 0,
                                total: Number(it.amount || it.unitPrice)
                            }))
                        }
                    }
                });
            }

            // Also check CashierPaymentRequest invoiceNumber
            const cashierReq = await prisma.cashierPaymentRequest.findFirst({
                where: {
                    OR: [
                        { invoiceNumber: cleaned },
                        { invoiceNumber: invCandidate },
                        { invoiceNumber: ipCandidate },
                        { invoiceNumber: { endsWith: `-${padded4}` } },
                        { invoiceNumber: { endsWith: `-${cleaned}` } },
                        { requestNumber: cleaned }
                    ]
                },
                include: {
                    opVisit: {
                        include: {
                            doctor: { select: LEAN_DOCTOR_SELECT },
                            patient: { select: LEAN_PATIENT_SELECT },
                            diagnosticOrders: {
                                include: {
                                    items: {
                                        select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                                    }
                                }
                            }
                        }
                    },
                    admission: {
                        include: {
                            doctor: { select: LEAN_DOCTOR_SELECT },
                            patient: { select: LEAN_PATIENT_SELECT },
                            diagnosticOrders: {
                                include: {
                                    items: {
                                        select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                                    }
                                }
                            }
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            });

            if (cashierReq && (cashierReq.opVisit || cashierReq.admission)) {
                const isIpReq = Boolean(cashierReq.admission);
                const v = cashierReq.admission || cashierReq.opVisit!;
                const pat = v.patient;
                const doc = v.doctor;
                const allItems = v.diagnosticOrders.flatMap(o => o.items || []);

                return NextResponse.json({
                    success: true,
                    data: {
                        displayBillNo: cashierReq.invoiceNumber || cleaned,
                        fullBillNumber: cashierReq.invoiceNumber || cleaned,
                        visit: isIpReq ? {
                            id: (v as unknown as AdmissionVisitStub).id,
                            tokenNumber: (v as unknown as AdmissionVisitStub).bedNumber ? `Bed ${(v as unknown as AdmissionVisitStub).bedNumber}` : ((v as unknown as AdmissionVisitStub).roomNumber ? `Room ${(v as unknown as AdmissionVisitStub).roomNumber}` : 'IP'),
                            patient: pat,
                            doctor: doc
                        } : v,
                        billData: {
                            billNo: cashierReq.invoiceNumber || cleaned,
                            billTitle: isIpReq ? 'IP Investigation Bill' : 'OP Bill',
                            amountReceivable: Number(cashierReq.amount),
                            amountReceived: Number(cashierReq.amount),
                            discountPercent: 0,
                            discountAmount: 0,
                            refBy: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Hospital',
                            cashierName: cashierReq.confirmedBy || 'Cashier',
                            splits: [
                                {
                                    paymentMode: cashierReq.paymentMode || 'Cash',
                                    amount: Number(cashierReq.amount),
                                    reference: null
                                }
                            ],
                            items: allItems.map(it => ({
                                name: it.bodyPart || it.scanType,
                                quantity: 1,
                                price: Number(it.cost || 0),
                                taxPercent: 0,
                                discountPercent: 0,
                                discountAmount: 0,
                                total: Number(it.cost || 0)
                            }))
                        }
                    }
                });
            }

            return NextResponse.json({ success: false, error: `Bill #${cleaned} not found.` }, { status: 404 });
        }

        // 2. If search for active admitted patients requested
        if (admissionSearch) {
            const query = admissionSearch.trim();
            const matchedAdmissions = await prisma.admission.findMany({
                where: {
                    status: 'admitted',
                    OR: [
                        { roomNumber: { contains: query } },
                        { bedNumber: { contains: query } },
                        { patient: { firstName: { contains: query } } },
                        { patient: { lastName: { contains: query } } },
                        { patient: { patientId: { contains: query } } },
                        { patient: { phone: { contains: query } } }
                    ]
                },
                include: {
                    patient: { select: LEAN_PATIENT_SELECT },
                    doctor: { select: LEAN_DOCTOR_SELECT },
                    diagnosticOrders: {
                        where: { status: { in: ['PENDING_PAYMENT', 'PENDING', 'PARTIALLY_BILLED'] } },
                        include: {
                            items: {
                                select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                            }
                        }
                    }
                },
                take: 15
            });

            return NextResponse.json({
                success: true,
                data: matchedAdmissions
            });
        }

        // 3. If specific admissionId requested
        if (admissionId) {
            const [admission, { displayBillNo }] = await Promise.all([
                prisma.admission.findUnique({
                    where: { id: admissionId },
                    include: {
                        patient: { select: LEAN_PATIENT_SELECT },
                        doctor: { select: LEAN_DOCTOR_SELECT },
                        diagnosticOrders: {
                            include: {
                                items: {
                                    select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                                }
                            },
                            orderBy: { createdAt: 'desc' }
                        },
                        cashierRequests: {
                            orderBy: { createdAt: 'desc' }
                        },
                        bills: {
                            select: {
                                id: true,
                                billNumber: true,
                                billDate: true,
                                createdAt: true,
                                totalAmount: true,
                                subtotal: true,
                                netAmount: true,
                                advancePaid: true,
                                discountAmount: true,
                                paymentStatus: true,
                                items: {
                                    select: {
                                        description: true
                                    }
                                }
                            },
                            orderBy: { createdAt: 'desc' }
                        }
                    }
                }),
                generateSequentialBillNumber(activeBillSeries, true)
            ]);

            if (!admission) {
                return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
            }

            // Concurrently fetch ALL pending diagnostic orders and treatment requests for this patient in IP
            const [allIpOrders, allIpRequests] = await Promise.all([
                prisma.diagnosticOrder.findMany({
                    where: {
                        patientId: admission.patientId,
                        admissionId: { not: null },
                        status: { in: ['PENDING_PAYMENT', 'PENDING', 'PARTIALLY_BILLED'] }
                    },
                    include: {
                        items: {
                            select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                        }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.cashierPaymentRequest.findMany({
                    where: {
                        patientId: admission.patientId,
                        admissionId: { not: null },
                        status: 'PENDING'
                    },
                    orderBy: { createdAt: 'desc' }
                })
            ]);

            const orderMap = new Map<string, any>();
            (admission.diagnosticOrders || []).forEach(o => orderMap.set(o.id, o));
            allIpOrders.forEach(o => orderMap.set(o.id, o));
            const combinedOrders = Array.from(orderMap.values());

            const reqMap = new Map<string, any>();
            (admission.cashierRequests || []).forEach(r => reqMap.set(r.id, r));
            allIpRequests.forEach(r => reqMap.set(r.id, r));
            const combinedRequests = Array.from(reqMap.values());

            // Extract treatment items from pending payment requests
            const treatmentItems: DiagnosticItemSummary[] = [];
            combinedRequests.forEach(pr => {
                if (pr.status === 'PENDING' && (pr.requestType === 'TREATMENT' || pr.requestType === 'PROCEDURE' || pr.notes?.toLowerCase().includes('treatment'))) {
                    let parsed: DiagnosticItemSummary[] = [];
                    try {
                        if (pr.opVisitData) {
                            parsed = JSON.parse(pr.opVisitData) as DiagnosticItemSummary[];
                        }
                    } catch {}

                    if (Array.isArray(parsed) && parsed.length > 0) {
                        parsed.forEach((t: DiagnosticItemSummary, idx: number) => {
                            const qty = Number(t.quantity || 1);
                            const rate = Number(t.rate || (Number(pr.amount) / qty) || 0);
                            treatmentItems.push({
                                id: t.id || `tx-${pr.id}-${idx}`,
                                bodyPart: t.treatmentName || 'Clinical Procedure',
                                scanType: 'Treatment',
                                cost: rate * qty,
                                unitPrice: rate,
                                quantity: qty,
                                notes: t.notes || '',
                                status: 'PENDING',
                                isDoctorPrescribed: true,
                                isTreatment: true,
                                paymentRequestId: pr.id
                            });
                        });
                    } else {
                        treatmentItems.push({
                            id: `tx-${pr.id}`,
                            bodyPart: pr.notes?.replace('Clinical Treatments Advised: ', '') || 'Clinical Procedure',
                            scanType: 'Treatment',
                            cost: Number(pr.amount || 0),
                            unitPrice: Number(pr.amount || 0),
                            quantity: 1,
                            notes: pr.notes || '',
                            status: 'PENDING',
                            isDoctorPrescribed: true,
                            isTreatment: true,
                            paymentRequestId: pr.id
                        });
                    }
                }
            });

            // Extract advance receipts and total advances paid so far for this IP admission
            const advanceRequests: any[] = [];
            let totalAdvancePaid = 0;

            (admission.cashierRequests || []).forEach(cr => {
                if (cr.status === 'PAID' && (cr.requestType === 'ADMISSION_ADVANCE' || cr.requestType === 'ADVANCE' || cr.notes?.toLowerCase().includes('advance'))) {
                    const amt = Number(cr.amount || 0);
                    totalAdvancePaid += amt;
                    advanceRequests.push({
                        id: cr.id,
                        requestNumber: cr.requestNumber || `ADV-${cr.id.slice(-6)}`,
                        createdAt: cr.createdAt,
                        paymentMode: cr.paymentMode || 'Cash',
                        amount: amt,
                        notes: cr.notes || 'Inpatient Stay Advance'
                    });
                }
            });

            (admission.bills || []).forEach(b => {
                const isAdv = (b.billNumber && b.billNumber.startsWith('ADV-')) ||
                              (b.items || []).some((it: any) => it.description?.toLowerCase().includes('advance'));
                if (isAdv) {
                    const amt = Number(b.totalAmount || b.subtotal || 0);
                    const alreadyPresent = advanceRequests.some(a => a.requestNumber === b.billNumber || Math.abs(a.amount - amt) < 0.01);
                    if (!alreadyPresent && amt > 0) {
                        totalAdvancePaid += amt;
                        advanceRequests.push({
                            id: b.id,
                            requestNumber: b.billNumber,
                            createdAt: b.billDate || b.createdAt,
                            paymentMode: 'Cash',
                            amount: amt,
                            notes: (b.items || [])[0]?.description || 'Advance Deposit Receipt'
                        });
                    }
                }
            });

            // Calculate advance utilized in previously generated non-advance bills and any refunds given
            let totalAdvanceUtilized = 0;
            let totalRefunded = 0;
            let totalSettledAmount = 0;
            const alreadyBilledItemDescriptions: string[] = [];

            (admission.cashierRequests || []).forEach(cr => {
                if (cr.status === 'PAID' && (cr.requestType === 'REFUND' || cr.requestType === 'ADVANCE_REFUND' || cr.notes?.toLowerCase().includes('refund'))) {
                    totalRefunded += Number(cr.amount || 0);
                }
            });

            (admission.bills || []).forEach(b => {
                const isAdv = (b.billNumber && b.billNumber.startsWith('ADV-')) ||
                              (b.items || []).some((it: any) => it.description?.toLowerCase().includes('advance'));
                if (!isAdv && (b.paymentStatus === 'paid' || b.paymentStatus === 'PAID')) {
                    const advFromBill = Number(b.advancePaid || 0);
                    const impliedAdv = Math.max(0, Number(b.totalAmount || b.subtotal || 0) - Number(b.netAmount || 0) - Number(b.discountAmount || 0));
                    totalAdvanceUtilized += advFromBill > 0 ? advFromBill : impliedAdv;
                    totalSettledAmount += Number(b.totalAmount || b.subtotal || 0);
                    (b.items || []).forEach((it: any) => {
                        if (it.description) alreadyBilledItemDescriptions.push(it.description.trim().toLowerCase());
                    });
                }
            });

            const availableAdvance = Math.max(0, totalAdvancePaid - totalAdvanceUtilized - totalRefunded);

            return NextResponse.json({
                success: true,
                data: {
                    admission,
                    patient: admission.patient,
                    doctor: admission.doctor,
                    orders: combinedOrders,
                    treatmentItems,
                    totalAdvancePaid: availableAdvance,
                    totalAdvanceDeposited: totalAdvancePaid,
                    totalAdvanceUtilized,
                    totalSettledAmount,
                    alreadyBilledItemDescriptions,
                    advanceRequests,
                    nextBillNo: displayBillNo
                }
            });
        }

        // 4. If specific visitId requested
        if (visitId) {
            const [visit, { displayBillNo }] = await Promise.all([
                prisma.oPVisit.findUnique({
                    where: { id: visitId },
                    include: {
                        patient: { select: LEAN_PATIENT_SELECT },
                        doctor: { select: LEAN_DOCTOR_SELECT },
                        diagnosticOrders: {
                            where: {
                                status: { in: ['PENDING_PAYMENT', 'PENDING', 'PARTIALLY_BILLED'] }
                            },
                            include: {
                                items: {
                                    select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                                }
                            },
                            orderBy: { createdAt: 'desc' }
                        },
                        paymentRequests: {
                            where: { status: 'PENDING' },
                            orderBy: { createdAt: 'desc' }
                        }
                    }
                }),
                generateSequentialBillNumber('INV', true)
            ]);

            if (!visit) {
                return NextResponse.json({ success: false, error: 'Visit not found' }, { status: 404 });
            }

            // Concurrently fetch ALL pending diagnostic orders and payment requests for this patient in OP
            const [allOpOrders, allOpRequests] = await Promise.all([
                prisma.diagnosticOrder.findMany({
                    where: {
                        patientId: visit.patientId,
                        admissionId: null,
                        status: { in: ['PENDING_PAYMENT', 'PENDING', 'PARTIALLY_BILLED'] }
                    },
                    include: {
                        items: {
                            select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                        }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.cashierPaymentRequest.findMany({
                    where: {
                        patientId: visit.patientId,
                        admissionId: null,
                        status: 'PENDING'
                    },
                    orderBy: { createdAt: 'desc' }
                })
            ]);

            const opOrderMap = new Map<string, any>();
            (visit.diagnosticOrders || []).forEach(o => opOrderMap.set(o.id, o));
            allOpOrders.forEach(o => opOrderMap.set(o.id, o));
            const combinedOpOrders = Array.from(opOrderMap.values());

            const opReqMap = new Map<string, any>();
            (visit.paymentRequests || []).forEach(r => opReqMap.set(r.id, r));
            allOpRequests.forEach(r => opReqMap.set(r.id, r));
            const combinedOpRequests = Array.from(opReqMap.values());

            // Extract treatment items from pending payment requests
            const treatmentItems: DiagnosticItemSummary[] = [];
            combinedOpRequests.forEach(pr => {
                if (pr.requestType === 'TREATMENT' || pr.requestType === 'PROCEDURE') {
                    let parsed: DiagnosticItemSummary[] = [];
                    try {
                        if (pr.opVisitData) {
                            parsed = JSON.parse(pr.opVisitData) as DiagnosticItemSummary[];
                        }
                    } catch {}

                    if (Array.isArray(parsed) && parsed.length > 0) {
                        parsed.forEach((t: DiagnosticItemSummary, idx: number) => {
                            const qty = Number(t.quantity || 1);
                            const rate = Number(t.rate || (Number(pr.amount) / qty) || 0);
                            treatmentItems.push({
                                id: t.id || `tx-${pr.id}-${idx}`,
                                bodyPart: t.treatmentName || 'Clinical Procedure',
                                scanType: 'Treatment',
                                cost: rate * qty,
                                unitPrice: rate,
                                quantity: qty,
                                notes: t.notes || '',
                                status: 'PENDING',
                                isDoctorPrescribed: true,
                                isTreatment: true,
                                paymentRequestId: pr.id
                            });
                        });
                    } else {
                        treatmentItems.push({
                            id: `tx-${pr.id}`,
                            bodyPart: pr.notes?.replace('Clinical Treatments Advised: ', '') || 'Clinical Procedure',
                            scanType: 'Treatment',
                            cost: Number(pr.amount || 0),
                            unitPrice: Number(pr.amount || 0),
                            quantity: 1,
                            notes: pr.notes || '',
                            status: 'PENDING',
                            isDoctorPrescribed: true,
                            isTreatment: true,
                            paymentRequestId: pr.id
                        });
                    }
                }
            });

            return NextResponse.json({
                success: true,
                data: {
                    visit,
                    patient: visit.patient,
                    doctor: visit.doctor,
                    orders: combinedOpOrders,
                    treatmentItems,
                    nextBillNo: displayBillNo
                }
            });
        }

        // 4. Fetch list of all patients with active diagnostic & treatment orders in parallel (fast & resilient)
        const includeAllActiveIP = searchParams.get('includeAllActiveIP') === 'true';
        const forceFresh = searchParams.get('fresh') === 'true';
        const cachedQueue = forceFresh ? null : getCachedInvestigationQueue(includeAllActiveIP);
        if (cachedQueue) {
            const { displayBillNo: freshNextBillNo } = await generateSequentialBillNumber(activeBillSeries, true);
            return NextResponse.json({
                success: true,
                data: {
                    ...cachedQueue,
                    nextBillNo: freshNextBillNo
                }
            });
        }

        const [pendingOrders, pendingTreatmentRequests, activeAdmissions] = await Promise.all([
            prisma.diagnosticOrder.findMany({
                where: {
                    status: { in: ['PENDING_PAYMENT', 'PENDING', 'PARTIALLY_BILLED'] }
                },
                include: {
                    patient: { select: LEAN_PATIENT_SELECT },
                    doctor: { select: LEAN_DOCTOR_SELECT },
                    opVisit: true,
                    admission: {
                        include: {
                            patient: { select: LEAN_PATIENT_SELECT },
                            doctor: { select: LEAN_DOCTOR_SELECT }
                        }
                    },
                    items: {
                        select: LEAN_DIAGNOSTIC_ORDER_ITEM_SELECT
                    }
                },
                orderBy: { createdAt: 'desc' },
                take: 100
            }).catch(e => {
                console.warn('Warning fetching pending diagnostic orders:', e?.message);
                return [];
            }),
            prisma.cashierPaymentRequest.findMany({
                where: {
                    status: 'PENDING',
                    requestType: { in: ['TREATMENT', 'PROCEDURE'] }
                },
                include: {
                    opVisit: {
                        include: {
                            patient: { select: LEAN_PATIENT_SELECT },
                            doctor: { select: LEAN_DOCTOR_SELECT }
                        }
                    },
                    admission: {
                        include: {
                            patient: { select: LEAN_PATIENT_SELECT },
                            doctor: { select: LEAN_DOCTOR_SELECT }
                        }
                    }
                },
                orderBy: { createdAt: 'desc' },
                take: 100
            }).catch(e => {
                console.warn('Warning fetching pending treatment requests:', e?.message);
                return [];
            }),
            includeAllActiveIP
                ? prisma.admission.findMany({
                    where: {
                        status: { in: ['admitted', 'ADMITTED', 'active', 'ACTIVE'] }
                    },
                    include: {
                        patient: true,
                        doctor: true
                    },
                    orderBy: { admissionDate: 'desc' }
                }).catch(e => {
                    console.warn('Warning fetching active admissions:', e?.message);
                    return [];
                })
                : Promise.resolve([])
        ]);

        // Unique queue items with cumulative aggregation for patients with multiple orders (one entry per patient)
        const queueMap = new Map<string, any>();
        
        pendingOrders.forEach(order => {
            const isIP = Boolean(order.admissionId);
            const pat = order.patient || order.admission?.patient;
            if (!pat?.id) return;
            const patKey = `${isIP ? 'IP' : 'OP'}_${pat.id}`;
            const pendingItems = (order.items || []).filter(i => i.status !== 'CANCELLED' && i.status !== 'BILLED');
            if (pendingItems.length === 0) return; // Skip if order has no remaining unbilled items

            const names = pendingItems.map(i => i.bodyPart || i.scanType).filter(Boolean);
            const orderPendingCost = pendingItems.reduce((s, i) => s + Number(i.cost || 0), 0);
            const doc = order.doctor || order.admission?.doctor;
            const displayRef = isIP
                ? (order.admission?.bedNumber ? `Bed ${order.admission.bedNumber}` : (order.admission?.roomNumber ? `Room ${order.admission.roomNumber}` : 'IP'))
                : (order.opVisit?.tokenNumber ? `T-${order.opVisit.tokenNumber}` : (pat?.patientId || 'N/A'));

            if (!queueMap.has(patKey)) {
                queueMap.set(patKey, {
                    id: patKey,
                    orderId: order.id,
                    orderIds: [order.id],
                    opVisitId: order.opVisitId || undefined,
                    admissionId: order.admissionId || undefined,
                    patientId: pat.id,
                    patientName: `${pat?.firstName || ''} ${pat?.lastName || ''}`.trim(),
                    opNumber: displayRef,
                    mrdNumber: pat?.patientId || 'N/A',
                    doctorName: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Hospital',
                    itemsCount: pendingItems.length,
                    totalCost: orderPendingCost,
                    testNames: names,
                    createdAt: order.createdAt,
                    type: isIP ? 'IP' : 'OP',
                    category: 'DIAGNOSTIC',
                    status: order.status
                });
            } else {
                const existing = queueMap.get(patKey);
                existing.itemsCount += pendingItems.length;
                existing.totalCost += orderPendingCost;
                existing.testNames = [...existing.testNames, ...names];
                if (!existing.orderIds.includes(order.id)) {
                    existing.orderIds.push(order.id);
                }
                if (new Date(order.createdAt) > new Date(existing.createdAt)) {
                    existing.createdAt = order.createdAt;
                    if (order.admissionId) existing.admissionId = order.admissionId;
                    if (order.opVisitId) existing.opVisitId = order.opVisitId;
                    if (displayRef && displayRef !== 'IP' && displayRef !== 'N/A') {
                        existing.opNumber = displayRef;
                    }
                }
            }
        });

        pendingTreatmentRequests.forEach(req => {
            const isIP = Boolean(req.admissionId && req.admission);
            const isOP = Boolean(req.opVisitId && req.opVisit);
            if (!isIP && !isOP) return;

            const pat = isIP ? req.admission!.patient : req.opVisit!.patient;
            if (!pat?.id) return;
            const patKey = `${isIP ? 'IP' : 'OP'}_${pat.id}`;
            const doc = isIP ? req.admission!.doctor : req.opVisit!.doctor;
            const treatName = req.notes?.replace('Clinical Treatments Advised: ', '') || 'Clinical Treatment';
            const displayRef = isIP
                ? (req.admission!.bedNumber ? `Bed ${req.admission!.bedNumber}` : (req.admission!.roomNumber ? `Room ${req.admission!.roomNumber}` : 'IP'))
                : (req.opVisit!.tokenNumber ? `T-${req.opVisit!.tokenNumber}` : (pat?.patientId || 'N/A'));

            if (!queueMap.has(patKey)) {
                queueMap.set(patKey, {
                    id: patKey,
                    orderId: req.id,
                    orderIds: [req.id],
                    opVisitId: isOP ? req.opVisitId! : undefined,
                    admissionId: isIP ? req.admissionId! : undefined,
                    patientId: pat.id,
                    patientName: `${pat.firstName} ${pat.lastName || ''}`.trim(),
                    opNumber: displayRef,
                    mrdNumber: pat.patientId || 'N/A',
                    doctorName: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Hospital',
                    itemsCount: 1,
                    totalCost: Number(req.amount || 0),
                    testNames: [treatName],
                    createdAt: req.createdAt,
                    type: isIP ? 'IP' : 'OP',
                    category: 'TREATMENT',
                    status: 'PENDING_PAYMENT'
                });
            } else {
                const existing = queueMap.get(patKey);
                existing.itemsCount += 1;
                existing.totalCost += Number(req.amount || 0);
                existing.testNames = [...existing.testNames, treatName];
                existing.category = 'ALL';
                if (!existing.orderIds.includes(req.id)) {
                    existing.orderIds.push(req.id);
                }
                if (new Date(req.createdAt) > new Date(existing.createdAt)) {
                    existing.createdAt = req.createdAt;
                    if (isIP && req.admissionId) existing.admissionId = req.admissionId;
                    if (isOP && req.opVisitId) existing.opVisitId = req.opVisitId;
                    if (displayRef && displayRef !== 'IP' && displayRef !== 'N/A') {
                        existing.opNumber = displayRef;
                    }
                }
            }
        });

        // Include all active IP admissions when requested (for pure IP Billing counter)
        if (includeAllActiveIP && Array.isArray(activeAdmissions)) {
            activeAdmissions.forEach((adm: any) => {
                if (!adm?.patient?.id) return;
                const patKey = `IP_${adm.patient.id}`;
                const displayRef = adm.bedNumber
                    ? `Bed ${adm.bedNumber}`
                    : (adm.roomNumber ? `Room ${adm.roomNumber}` : 'IP');
                const doc = adm.doctor;

                if (!queueMap.has(patKey)) {
                    queueMap.set(patKey, {
                        id: patKey,
                        admissionId: adm.id,
                        patientId: adm.patient.id,
                        patientName: `${adm.patient.firstName || ''} ${adm.patient.lastName || ''}`.trim(),
                        opNumber: displayRef,
                        mrdNumber: adm.patient.patientId || 'N/A',
                        doctorName: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Hospital',
                        itemsCount: 0,
                        totalCost: 0,
                        testNames: [],
                        createdAt: adm.admissionDate || adm.createdAt,
                        type: 'IP',
                        category: 'ADMISSION',
                        status: 'ADMITTED'
                    });
                } else {
                    const existing = queueMap.get(patKey);
                    if (!existing.admissionId) existing.admissionId = adm.id;
                    if (displayRef && displayRef !== 'IP') existing.opNumber = displayRef;
                }
            });
        }

        const { displayBillNo } = await generateSequentialBillNumber(activeBillSeries, true);
        const responseData = {
            queue: Array.from(queueMap.values()),
            nextBillNo: displayBillNo
        };
        setCachedInvestigationQueue(includeAllActiveIP, responseData);

        return NextResponse.json({
            success: true,
            data: responseData
        });
    } catch (error: unknown) {
        console.error('Error fetching diagnostic billing data:', error);
        const errorMsg = error instanceof Error ? error.message : 'Failed to fetch diagnostic billing data';
        return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
    }
}

// POST: Save Investigation Bill, remove declined tests, collect payment
async function _hms_POST(request: NextRequest) {
    try {
        const session = await getSession();
        const body = await request.json();
        const {
            opVisitId,
            admissionId,
            diagnosticOrderId,
            diagnosticOrderIds = [],
            patientId,
            patientType = 'OP',
            section = 'INVESTIGATION',
            paymentMode = 'CASH',
            billedItems = [],
            removedItems = [],
            grossAmount = 0,
            discountPercent = 0,
            discountAmount = 0,
            discountRemarks: _discountRemarks = '',
            netAmount = 0,
            advanceDeducted = 0,
            refundAmount = 0,
            remarks = '',
            referringDoctor: _referringDoctor = ''
        } = body;
        void _discountRemarks;
        void _referringDoctor;

        if (!patientId) {
            return NextResponse.json({ success: false, error: 'Patient ID is required' }, { status: 400 });
        }

        if (!billedItems || billedItems.length === 0) {
            return NextResponse.json({ success: false, error: 'At least one investigation test must be selected for billing' }, { status: 400 });
        }

        // 1. Generate unique sequential bill number (continuous across days)
        const targetBillSeries: 'INV' | 'IP' = body.billSeries === 'IP' ? 'IP' : 'INV';
        const { displayBillNo, fullBillNumber } = await generateSequentialBillNumber(targetBillSeries);

        // 2. Fetch patient details
        const patient = await prisma.patient.findUnique({
            where: { id: patientId }
        });
        if (!patient) {
            return NextResponse.json({ success: false, error: 'Patient not found' }, { status: 404 });
        }

        type AllowedPaymentMode = 'CASH' | 'CARD' | 'UPI' | 'NET_BANKING' | 'CHEQUE' | 'INSURANCE';
        const safePaymentMode = (['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE'].includes(paymentMode) ? paymentMode : 'CASH') as AllowedPaymentMode;

        // 3. Create the Bill record
        const bill = await prisma.bill.create({
            data: {
                billNumber: fullBillNumber,
                billType: patientType === 'IP' ? 'IP' : 'OP',
                patientId,
                opVisitId: opVisitId || undefined,
                admissionId: admissionId || undefined,
                billDate: new Date(),
                subtotal: Number(grossAmount),
                discountPercent: Number(discountPercent) || 0,
                discountAmount: Number(discountAmount) || 0,
                cgstPercent: 0,
                cgstAmount: 0,
                sgstPercent: 0,
                sgstAmount: 0,
                gstAmount: 0,
                totalAmount: Number(grossAmount) - (Number(discountAmount) || 0),
                advancePaid: Number(advanceDeducted) > 0
                    ? Number(advanceDeducted)
                    : (Number(netAmount) === 0 && Number(grossAmount) > 0 ? (Number(grossAmount) - (Number(discountAmount) || 0)) : 0),
                balanceAmount: Number(netAmount),
                netAmount: Number(netAmount),
                paymentStatus: 'paid',
                paymentMode: safePaymentMode,
                createdBy: session?.username || 'admin',
                items: {
                    create: billedItems.map((item: DiagnosticItemSummary) => ({
                        description: item.testName || item.description || 'Test',
                        quantity: 1,
                        unitPrice: Number(item.cost || item.amount || item.price || 0),
                        amount: Number(item.cost || item.amount || item.price || 0),
                        paymentMode: safePaymentMode
                    }))
                }
            },
            include: {
                items: true
            }
        });

        // 4. Update DiagnosticOrder and DiagnosticOrderItems
        // A. For billed items: set status = 'BILLED' (or 'PENDING' in lab worklist)
        for (const bItem of billedItems) {
            const isNonDiagnosticHead = !bItem.id ||
                bItem.id.startsWith('new-') ||
                bItem.id.startsWith('head-') ||
                bItem.id.startsWith('adv-') ||
                bItem.id.startsWith('tx-');

            if (!isNonDiagnosticHead) {
                // Verify item actually exists in diagnostic_order_items before updating
                const existingItem = await prisma.diagnosticOrderItem.findUnique({
                    where: { id: bItem.id },
                    select: { id: true, orderId: true }
                }).catch(() => null);

                if (existingItem) {
                    await prisma.diagnosticOrderItem.update({
                        where: { id: bItem.id },
                        data: {
                            status: 'BILLED',
                            cost: Number(bItem.cost || bItem.amount || 0)
                        }
                    }).catch(() => {});
                }
            } else if (bItem.id?.startsWith('new-')) {
                // If it's a newly added test during billing
                const targetOrderId = diagnosticOrderId || (Array.isArray(diagnosticOrderIds) ? diagnosticOrderIds[0] : null);
                if (targetOrderId) {
                    await prisma.diagnosticOrderItem.create({
                        data: {
                            orderId: targetOrderId,
                            bodyPart: bItem.testName || bItem.description,
                            scanType: bItem.category || section || 'Investigation',
                            cost: Number(bItem.cost || bItem.amount || 0),
                            status: 'BILLED'
                        }
                    }).catch(() => {});
                }
            } else if (bItem.id?.startsWith('tx-') || bItem.paymentRequestId) {
                // Update associated treatment cashier request if present
                const reqId = bItem.paymentRequestId || bItem.id.replace(/^tx-/, '').split('-')[0];
                if (reqId) {
                    await prisma.cashierPaymentRequest.update({
                        where: { id: reqId },
                        data: {
                            status: 'PAID',
                            invoiceNumber: displayBillNo,
                            paymentMode: paymentMode || 'CASH',
                            confirmedAt: new Date(),
                            confirmedBy: session?.username || 'admin'
                        }
                    }).catch(() => {});
                }
            }
        }

        // B. For removed items: they are deferred / unbilled in this transaction,
        // so they REMAIN PENDING (do not cancel them so they reappear in queue for later billing)
        for (const rItem of removedItems) {
            const isNonDiagnosticHead = !rItem.id ||
                rItem.id.startsWith('new-') ||
                rItem.id.startsWith('head-') ||
                rItem.id.startsWith('adv-') ||
                rItem.id.startsWith('tx-');

            if (!isNonDiagnosticHead) {
                const existingItem = await prisma.diagnosticOrderItem.findUnique({
                    where: { id: rItem.id },
                    select: { id: true }
                }).catch(() => null);

                if (existingItem) {
                    await prisma.diagnosticOrderItem.update({
                        where: { id: rItem.id },
                        data: {
                            status: 'PENDING'
                        }
                    }).catch(() => {});
                }
            }
        }

        // C. Update parent DiagnosticOrders status accurately based on whether unbilled items remain
        const orderIdsToCheck = new Set<string>();
        const isValidOrderId = (id: string | null | undefined): boolean =>
            Boolean(id && !id.startsWith('head-') && !id.startsWith('adv-') && !id.startsWith('tx-') && !id.startsWith('new-'));

        if (isValidOrderId(diagnosticOrderId)) orderIdsToCheck.add(diagnosticOrderId!);
        if (Array.isArray(diagnosticOrderIds)) {
            diagnosticOrderIds.forEach((id: string) => { if (isValidOrderId(id)) orderIdsToCheck.add(id); });
        }
        for (const bItem of billedItems) {
            if (isValidOrderId(bItem.orderId)) orderIdsToCheck.add(bItem.orderId!);
        }
        for (const rItem of removedItems) {
            if (isValidOrderId(rItem.orderId)) orderIdsToCheck.add(rItem.orderId!);
        }

        for (const orderId of Array.from(orderIdsToCheck)) {
            const existingOrder = await prisma.diagnosticOrder.findUnique({
                where: { id: orderId },
                select: { id: true }
            }).catch(() => null);

            if (!existingOrder) continue;

            const remainingCount = await prisma.diagnosticOrderItem.count({
                where: {
                    orderId,
                    status: { notIn: ['BILLED', 'CANCELLED'] }
                }
            }).catch(() => 0);

            if (remainingCount > 0) {
                // Partial billing: Some tests are billed now, remaining tests stay pending for later billing
                await prisma.diagnosticOrder.update({
                    where: { id: orderId },
                    data: {
                        status: 'PARTIALLY_BILLED',
                        notes: `Partially Billed (Bill #${displayBillNo}) - ${remainingCount} test(s) pending`
                    }
                }).catch(() => {});
            } else {
                // Complete billing: All prescribed tests in this order are now billed
                await prisma.diagnosticOrder.update({
                    where: { id: orderId },
                    data: {
                        status: 'BILLED',
                        notes: remarks ? `Billed (Bill #${displayBillNo}): ${remarks}` : `Billed (Bill #${displayBillNo})`
                    }
                }).catch(() => {});
            }
        }

        // 5. Update CashierPaymentRequests matching this OP visit (Diagnostics + Treatments)
        if (opVisitId) {
            const pendingReqs = await prisma.cashierPaymentRequest.findMany({
                where: {
                    opVisitId,
                    requestType: { in: ['DIAGNOSTIC', 'TREATMENT', 'PROCEDURE'] },
                    status: 'PENDING'
                }
            }).catch(() => []);

            for (let i = 0; i < pendingReqs.length; i++) {
                const pr = pendingReqs[i];
                const prAmt = Number(pr.amount || 0);
                const isRemoved = Array.isArray(removedItems) && removedItems.some((r: DiagnosticItemSummary) => Number(r.cost) === prAmt);

                await prisma.cashierPaymentRequest.update({
                    where: { id: pr.id },
                    data: {
                        status: isRemoved && removedItems.length > 0 ? 'CANCELLED' : 'PAID',
                        paymentMode: paymentMode || 'CASH',
                        invoiceNumber: i === 0 ? displayBillNo : null,
                        confirmedAt: new Date(),
                        confirmedBy: session?.username || 'admin',
                        notes: isRemoved
                            ? `Declined/cancelled by patient during billing (Bill #${displayBillNo})`
                            : remarks ? `Paid for ${billedItems.length} item(s). Remarks: ${remarks}` : `Paid (Bill #${displayBillNo})`
                    }
                }).catch(async () => {
                    await prisma.cashierPaymentRequest.update({
                        where: { id: pr.id },
                        data: {
                            status: isRemoved && removedItems.length > 0 ? 'CANCELLED' : 'PAID',
                            paymentMode: paymentMode || 'CASH',
                            confirmedAt: new Date(),
                            confirmedBy: session?.username || 'admin'
                        }
                    }).catch(() => {});
                });
            }

            // 6. Record op_billing_items for treatment & procedure items
            for (const bi of billedItems) {
                const isTx = bi.isTreatment || (bi.category || '').toLowerCase().includes('treatment') || (bi.category || '').toLowerCase().includes('physiotherapy');
                if (isTx) {
                    const opBillingItemId = crypto.randomUUID();
                    const pMode = paymentMode ? String(paymentMode).toUpperCase() : 'CASH';
                    await prisma.$executeRawUnsafe(`
                        INSERT INTO op_billing_items (id, opVisitId, description, amount, paymentMode, createdAt, updatedAt)
                        VALUES ('${opBillingItemId}', '${opVisitId}', '${(bi.testName || bi.name || '').replace(/'/g, "''")}', ${Number(bi.cost || bi.price || 0)}, '${pMode}', NOW(), NOW())
                    `).catch(() => {});
                }
            }

            // 7. Update OP visit station
            const hasDiagnosticTests = billedItems.some((i: DiagnosticItemSummary) => !i.isTreatment && !(i.category || '').toLowerCase().includes('treatment'));
            await prisma.oPVisit.update({
                where: { id: opVisitId },
                data: {
                    currentStation: hasDiagnosticTests ? 'INVESTIGATION' : 'CONSULTATION'
                }
            }).catch(() => {});
        }

        // 6. Update CashierPaymentRequests matching IP Admission
        if (admissionId) {
            const pendingAdmReqs = await prisma.cashierPaymentRequest.findMany({
                where: {
                    admissionId,
                    requestType: { in: ['DIAGNOSTIC', 'TREATMENT', 'PROCEDURE'] },
                    status: 'PENDING'
                }
            }).catch(() => []);

            for (let i = 0; i < pendingAdmReqs.length; i++) {
                const pr = pendingAdmReqs[i];
                const prAmt = Number(pr.amount || 0);
                const isRemoved = Array.isArray(removedItems) && removedItems.some((r: DiagnosticItemSummary) => Number(r.cost) === prAmt);

                await prisma.cashierPaymentRequest.update({
                    where: { id: pr.id },
                    data: {
                        status: isRemoved && removedItems.length > 0 ? 'CANCELLED' : 'PAID',
                        paymentMode: paymentMode || 'CASH',
                        invoiceNumber: i === 0 ? displayBillNo : null,
                        confirmedAt: new Date(),
                        confirmedBy: session?.username || 'admin',
                        notes: isRemoved
                            ? `Declined/cancelled by patient during billing (Bill #${displayBillNo})`
                            : remarks ? `Paid for ${billedItems.length} item(s). Remarks: ${remarks}` : `Paid (Bill #${displayBillNo})`
                    }
                }).catch(() => {});
            }
        }

        // 7. Record Excess Advance Refund to Patient if stay bill is less than advance
        if (Number(refundAmount) > 0 && admissionId) {
            const refReqNum = `REF-${Date.now().toString().slice(-6)}`;
            await prisma.cashierPaymentRequest.create({
                data: {
                    requestNumber: refReqNum,
                    admissionId,
                    patientId,
                    requestType: 'ADVANCE_REFUND',
                    amount: Number(refundAmount),
                    status: 'PAID',
                    paymentMode: safePaymentMode,
                    notes: `Excess Advance Refund on Bill #${displayBillNo}`,
                    confirmedAt: new Date(),
                    confirmedBy: session?.username || 'admin'
                }
            }).catch(() => {});
        }

        // Invalidate in-memory caches upon new bill creation
        invalidateInvestigationQueueCache();
        if (admissionId) {
            ipServerCache.invalidateAllAdmissionData(admissionId);
        }

        return NextResponse.json({
            success: true,
            data: {
                bill,
                displayBillNo,
                fullBillNumber,
                billedCount: billedItems.length,
                removedCount: removedItems.length,
                netAmount: Number(netAmount)
            }
        });
    } catch (error: unknown) {
        console.error('Error creating investigation bill:', error);
        const errorMsg = error instanceof Error ? error.message : 'Failed to save investigation bill';
        return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT', 'FRONT_DESK', 'RECEPTIONIST']);
