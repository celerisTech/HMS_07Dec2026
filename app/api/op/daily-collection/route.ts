import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, parseHospitalDate } from '@/lib/utils/time';
import { format } from 'date-fns';
import { randomUUID } from 'crypto';
// session handled by withAuth

async function ensureDailyExpensesTable() {
    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS daily_expenses (
            id VARCHAR(64) PRIMARY KEY,
            givenTo VARCHAR(255) NOT NULL,
            amount DECIMAL(12, 2) NOT NULL,
            expenseDate DATETIME NOT NULL,
            purpose VARCHAR(500) NOT NULL,
            paymentType VARCHAR(50) NOT NULL DEFAULT 'CASH',
            createdBy VARCHAR(255) NULL,
            createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

async function _hms_DELETE(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const expenseId = searchParams.get('expenseId');
        const billingItemId = searchParams.get('billingItemId');

        if (expenseId) {
            const session = (request as AuthenticatedRequest).user;
            const roleUpper = String(session?.role || '').toUpperCase();
            const privUpper = String(session?.privilege || '').toUpperCase();
            const canExp = ['ADMIN', 'FRONT_DESK', 'RECEPTIONIST'].includes(roleUpper) || ['ADMIN', 'FRONT_DESK', 'RECEPTIONIST'].includes(privUpper);
            if (!canExp) {
                return NextResponse.json({ success: false, error: 'Only Admin or Receptionist can delete expenses' }, { status: 403 });
            }
            await ensureDailyExpensesTable();
            await prisma.$executeRawUnsafe(
                'DELETE FROM daily_expenses WHERE id = ?',
                expenseId
            );
            return NextResponse.json({
                success: true,
                message: 'Expense deleted successfully',
            });
        }

        if (!billingItemId) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Billing Item ID parameter is required',
                },
                { status: 400 }
            );
        }

        // Delete the billing item from op_billing_items
        await prisma.$executeRawUnsafe(
            'DELETE FROM op_billing_items WHERE id = ?',
            billingItemId
        );

        return NextResponse.json({
            success: true,
            message: 'Billing item deleted successfully',
        });
    } catch (error: any) {
        console.error('Error deleting billing item:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to delete billing item',
            },
            { status: 500 }
        );
    }
}

async function _hms_PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { opVisitId, amounts } = body;

        if (!opVisitId || !amounts) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'OP Visit ID and amounts are required',
                },
                { status: 400 }
            );
        }

        // Delete existing billing items for this visit
        await prisma.$executeRawUnsafe(
            'DELETE FROM op_billing_items WHERE opVisitId = ?',
            opVisitId
        );

        // Create new billing items with updated amounts
        const items = [];

        // Consultation Fee - Digital
        if (parseFloat(amounts.consultationDigital) > 0) {
            items.push({
                opVisitId,
                description: 'Consultation Fees - Digital',
                amount: parseFloat(amounts.consultationDigital),
                paymentMode: 'UPI',
            });
        }

        // Consultation Fee - Cash
        if (parseFloat(amounts.consultationCash) > 0) {
            items.push({
                opVisitId,
                description: 'Consultation Fees - Cash',
                amount: parseFloat(amounts.consultationCash),
                paymentMode: 'CASH',
            });
        }

        // Medicine Fee - Digital
        if (parseFloat(amounts.medicineDigital) > 0) {
            items.push({
                opVisitId,
                description: 'Medicine Fees - Digital',
                amount: parseFloat(amounts.medicineDigital),
                paymentMode: 'UPI',
            });
        }

        // Medicine Fee - Cash
        if (parseFloat(amounts.medicineCash) > 0) {
            items.push({
                opVisitId,
                description: 'Medicine Fees - Cash',
                amount: parseFloat(amounts.medicineCash),
                paymentMode: 'CASH',
            });
        }

        // Others - Digital
        if (parseFloat(amounts.othersDigital) > 0) {
            items.push({
                opVisitId,
                description: 'Others Fees - Digital',
                amount: parseFloat(amounts.othersDigital),
                paymentMode: 'UPI',
            });
        }

        // Others - Cash
        if (parseFloat(amounts.othersCash) > 0) {
            items.push({
                opVisitId,
                description: 'Others Fees - Cash',
                amount: parseFloat(amounts.othersCash),
                paymentMode: 'CASH',
            });
        }

        // Insert new billing items
        const now = new Date();

        // Get current user session
        const session = (request as AuthenticatedRequest).user;
        const userId = session?.id || null;

        for (const item of items) {
            const itemId = crypto.randomUUID();
            await prisma.$executeRawUnsafe(
                'INSERT INTO op_billing_items (id, opVisitId, description, amount, paymentMode, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
                itemId,
                item.opVisitId,
                item.description,
                item.amount,
                item.paymentMode,
                now,
                now
            );
        }

        return NextResponse.json({
            success: true,
            message: 'Billing items updated successfully',
        });
    } catch (error: any) {
        console.error('Error updating billing items:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to update billing items',
            },
            { status: 500 }
        );
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const body = await request.json();
        const givenTo = String(body?.givenTo || '').trim();
        const amount = Number(body?.amount || 0);
        const expenseDateRaw = String(body?.expenseDate || '').trim();
        const purpose = String(body?.purpose || '').trim();
        const paymentType = String(body?.paymentType || 'CASH').trim().toUpperCase();

        if (!givenTo) {
            return NextResponse.json({ success: false, error: 'Whom (recipient) is required' }, { status: 400 });
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            return NextResponse.json({ success: false, error: 'Valid expense amount (> 0) is required' }, { status: 400 });
        }
        if (!purpose) {
            return NextResponse.json({ success: false, error: 'Purpose of expense is required' }, { status: 400 });
        }

        const parsedDate = expenseDateRaw ? new Date(expenseDateRaw) : new Date();
        if (isNaN(parsedDate.getTime())) {
            return NextResponse.json({ success: false, error: 'Invalid expense date & time' }, { status: 400 });
        }

        const session = (request as AuthenticatedRequest).user;
        const createdBy = session?.fullName || session?.username || 'Staff';
        const id = `EXP-${randomUUID().slice(0, 12)}`;

        await ensureDailyExpensesTable();
        await prisma.$executeRawUnsafe(
            `INSERT INTO daily_expenses (id, givenTo, amount, expenseDate, purpose, paymentType, createdBy)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            id,
            givenTo,
            amount,
            parsedDate,
            purpose,
            paymentType || 'CASH',
            createdBy
        );

        return NextResponse.json({
            success: true,
            data: {
                id,
                givenTo,
                amount,
                expenseDate: parsedDate.toISOString(),
                purpose,
                paymentType: paymentType || 'CASH',
                createdBy,
            },
        });
    } catch (error: any) {
        console.error('Error creating daily expense:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to save daily expense' },
            { status: 500 }
        );
    }
}


async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');
        const date = searchParams.get('date');

        const hospitalTz = await getServerHospitalTimezone();
        let startDateTime: Date;
        let endDateTime: Date;

        if (startDateParam && endDateParam) {
            startDateTime = parseHospitalDate(startDateParam, hospitalTz)!;
            endDateTime = getHospitalDayRange(endDateParam, hospitalTz).end;
        } else if (date) {
            const range = getHospitalDayRange(date, hospitalTz);
            startDateTime = range.start;
            endDateTime = range.nextDay;
        } else {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Date or Date Range parameters are required',
                },
                { status: 400 }
            );
        }

        // Get current user session for filtering
        const session = (request as AuthenticatedRequest).user;
        const isDoctor = session?.role === 'DOCTOR';
        const userId = session?.id;

        // Fetch all OP billing items for the selected range using raw SQL
        // If user is a doctor, filter by their userId (which matches doctorId in op_visits)
        let billingItems;
        if (isDoctor && userId) {
            billingItems = await prisma.$queryRaw<any[]>`
                SELECT 
                    obi.id,
                    obi.opVisitId,
                    obi.description,
                    obi.amount,
                    obi.paymentMode,
                    obi.createdAt,
                    ov.tokenNumber,
                    ov.visitDate,
                    ov.doctorId,
                    p.id as patientDbId,
                    p.patientId,
                    p.firstName,
                    p.lastName
                FROM op_billing_items obi
                INNER JOIN op_visits ov ON obi.opVisitId = ov.id
                INNER JOIN patients p ON ov.patientId = p.id
                WHERE ov.visitDate >= ${startDateTime}
                AND ov.visitDate <= ${endDateTime}
                AND ov.doctorId = ${userId}
                ORDER BY ov.visitDate ASC, ov.tokenNumber ASC, obi.createdAt ASC
            `;
        } else {
            billingItems = await prisma.$queryRaw<any[]>`
                SELECT 
                    obi.id,
                    obi.opVisitId,
                    obi.description,
                    obi.amount,
                    obi.paymentMode,
                    obi.createdAt,
                    ov.tokenNumber,
                    ov.visitDate,
                    ov.doctorId,
                    p.id as patientDbId,
                    p.patientId,
                    p.firstName,
                    p.lastName
                FROM op_billing_items obi
                INNER JOIN op_visits ov ON obi.opVisitId = ov.id
                INNER JOIN patients p ON ov.patientId = p.id
                WHERE ov.visitDate >= ${startDateTime}
                AND ov.visitDate <= ${endDateTime}
                ORDER BY ov.visitDate ASC, ov.tokenNumber ASC, obi.createdAt ASC
            `;
        }

        // Group billing items by visit
        const groupedByVisit = new Map<string, any>();

        billingItems.forEach((item: any) => {
            const visitId = item.opVisitId;

            if (!groupedByVisit.has(visitId)) {
                groupedByVisit.set(visitId, {
                    opVisitId: visitId,
                    tokenNumber: item.tokenNumber,
                    visitDate: item.visitDate,
                    patient: {
                        id: item.patientDbId,
                        patientId: item.patientId,
                        firstName: item.firstName,
                        lastName: item.lastName,
                    },
                    items: [],
                });
            }

            groupedByVisit.get(visitId)!.items.push({
                id: item.id,
                description: item.description,
                amount: item.amount,
                paymentMode: item.paymentMode,
                createdAt: item.createdAt,
            });
        });

        // Convert map to array
        const visits = Array.from(groupedByVisit.values());

        // Generate sequential IDs for each visit based on ITS OWN DATE
        visits.forEach((visit: any, index: number) => {
            const dateStr = format(new Date(visit.visitDate), 'yyyyMMdd');
            visit.serialId = `OPT-${dateStr}-${String(index + 1).padStart(3, '0')}`;
        });

        // Calculate aggregations
        const paymentModeTotals: Record<string, number> = {};
        const medicineFeesBreakdown = {
            cash: 0,
            upi: 0,
            total: 0,
        };
        const consultationFeesBreakdown = {
            cash: 0,
            upi: 0,
            total: 0,
        };
        const othersBreakdown = {
            cash: 0,
            upi: 0,
            total: 0,
        };
        let grandTotal = 0;

        billingItems.forEach((item: any) => {
            const amount = parseFloat(item.amount.toString());
            grandTotal += amount;

            // Aggregate by payment mode (for backward compatibility)
            const paymentMode = item.paymentMode || 'UNKNOWN';
            paymentModeTotals[paymentMode] = (paymentModeTotals[paymentMode] || 0) + amount;

            // Determine fee category (case-insensitive)
            const description = (item.description || '').toLowerCase();
            const isMedicineFee = description.includes('medicine');
            const isConsultationFee = description.includes('consultation');
            const isOthersFee = description.includes('others');

            console.log(`[DEBUG] Item: "${item.description}" | Med:${isMedicineFee} | Cons:${isConsultationFee} | Others:${isOthersFee} | Mode:${paymentMode} | Amt:₹${amount}`);

            // Aggregate by fee category and payment mode
            if (isMedicineFee) {
                medicineFeesBreakdown.total += amount;
                if (paymentMode === 'CASH') {
                    medicineFeesBreakdown.cash += amount;
                } else if (paymentMode === 'UPI' || paymentMode === 'CARD') {
                    medicineFeesBreakdown.upi += amount;
                }
            } else if (isConsultationFee) {
                consultationFeesBreakdown.total += amount;
                if (paymentMode === 'CASH') {
                    consultationFeesBreakdown.cash += amount;
                } else if (paymentMode === 'UPI' || paymentMode === 'CARD') {
                    consultationFeesBreakdown.upi += amount;
                }
            } else if (isOthersFee) {
                // Others fees
                othersBreakdown.total += amount;
                if (paymentMode === 'CASH') {
                    othersBreakdown.cash += amount;
                } else if (paymentMode === 'UPI' || paymentMode === 'CARD') {
                    othersBreakdown.upi += amount;
                }
            } else {
                // Legacy: All other fees that don't match the new structure
                othersBreakdown.total += amount;
                if (paymentMode === 'CASH') {
                    othersBreakdown.cash += amount;
                } else if (paymentMode === 'UPI' || paymentMode === 'CARD') {
                    othersBreakdown.upi += amount;
                }
            }
        });

        // Fetch OP & IP collections from Bills and Cashier Payment Requests concurrently
        const [paidBills, paidCashierRequests] = await Promise.all([
            prisma.bill.findMany({
                where: {
                    paymentStatus: { in: ['paid', 'PAID'] },
                    billDate: {
                        gte: startDateTime,
                        lte: endDateTime,
                    },
                },
                include: {
                    patient: {
                        select: { id: true, patientId: true, firstName: true, lastName: true },
                    },
                    items: {
                        select: { description: true },
                    },
                },
                orderBy: { billDate: 'desc' },
            }).catch(() => []),
            prisma.cashierPaymentRequest.findMany({
                where: {
                    status: { in: ['PAID', 'COMPLETED'] },
                    createdAt: {
                        gte: startDateTime,
                        lte: endDateTime,
                    },
                },
                orderBy: { createdAt: 'desc' },
            }).catch(() => []),
        ]);

        const opCollectionBreakdown = { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };
        const ipCollectionBreakdown = { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };

        const serviceBreakdown = {
            opRegAndConsult: { label: 'OP Registration & Consultation', cash: 0, upi: 0, card: 0, insurance: 0, total: 0, count: 0 },
            opInvestigations: { label: 'OP Investigation & Treatment', cash: 0, upi: 0, card: 0, insurance: 0, total: 0, count: 0 },
            ipAdvances: { label: 'IP Advance Deposit', cash: 0, upi: 0, card: 0, insurance: 0, total: 0, count: 0 },
            ipSettlementAndTests: { label: 'IP Stay Settlement & Tests', cash: 0, upi: 0, card: 0, insurance: 0, total: 0, count: 0 },
        };

        const addToBreakdown = (
            target: { cash: number; upi: number; card: number; insurance: number; total: number; count?: number },
            amt: number,
            modeRaw?: string | null
        ) => {
            if (!amt || amt <= 0) return;
            const mode = String(modeRaw || 'CASH').toUpperCase();
            target.total += amt;
            if (typeof target.count === 'number') target.count += 1;
            if (mode.includes('INSURANCE')) {
                target.insurance += amt;
            } else if (mode.includes('CARD')) {
                target.card += amt;
            } else if (mode.includes('CASH') && !mode.includes('UPI') && !mode.includes('NET')) {
                target.cash += amt;
            } else {
                target.upi += amt;
            }
        };

        const transactions: Array<{
            id: string;
            receiptNo: string;
            date: Date | string;
            patientName: string;
            uhid: string;
            type: 'OP' | 'IP';
            category: string;
            paymentMode: string;
            amount: number;
        }> = [];

        const billShortNumbers = new Set<string>();
        paidBills.forEach((b: any) => {
            const amt = Number(b.netAmount || 0);
            const shortNo = b.billNumber?.includes('-') ? b.billNumber.split('-').pop()?.replace(/^0+/, '') || b.billNumber : b.billNumber;
            if (shortNo) billShortNumbers.add(shortNo);
            if (b.billNumber) billShortNumbers.add(b.billNumber);

            const patName = b.patient ? `${b.patient.firstName || ''} ${b.patient.lastName || ''}`.trim() : 'Patient';
            const uhid = b.patient?.patientId || '—';
            const itemSummary = Array.isArray(b.items) && b.items.length > 0
                ? b.items.map((it: any) => it.description).filter(Boolean).slice(0, 2).join(', ')
                : (b.billType === 'IP' ? 'IP Billing' : 'OP Investigation / Treatment');

            if (b.billType === 'IP') {
                addToBreakdown(ipCollectionBreakdown, amt, b.paymentMode);
                const isAdvBill = b.billNumber?.startsWith('ADV-') || itemSummary.toLowerCase().includes('advance');
                addToBreakdown(isAdvBill ? serviceBreakdown.ipAdvances : serviceBreakdown.ipSettlementAndTests, amt, b.paymentMode);
                if (amt > 0) {
                    transactions.push({
                        id: b.id,
                        receiptNo: shortNo || b.billNumber,
                        date: b.billDate || b.createdAt,
                        patientName: patName,
                        uhid,
                        type: 'IP',
                        category: isAdvBill ? 'IP Advance Deposit' : itemSummary,
                        paymentMode: String(b.paymentMode || 'CASH'),
                        amount: amt,
                    });
                }
            } else if (b.billType === 'OP') {
                addToBreakdown(opCollectionBreakdown, amt, b.paymentMode);
                const lowerSummary = itemSummary.toLowerCase();
                const isRegOrConsult =
                    b.billNumber?.startsWith('REG-') ||
                    lowerSummary.includes('consultation') ||
                    lowerSummary.includes('registration') ||
                    lowerSummary.includes('visit fee');
                addToBreakdown(isRegOrConsult ? serviceBreakdown.opRegAndConsult : serviceBreakdown.opInvestigations, amt, b.paymentMode);
                if (amt > 0) {
                    transactions.push({
                        id: b.id,
                        receiptNo: shortNo || b.billNumber,
                        date: b.billDate || b.createdAt,
                        patientName: patName,
                        uhid,
                        type: 'OP',
                        category: itemSummary,
                        paymentMode: String(b.paymentMode || 'CASH'),
                        amount: amt,
                    });
                }
            }
        });

        paidCashierRequests.forEach((req: any) => {
            const amt = Number(req.amount || 0);
            const rType = String(req.requestType || '').toUpperCase();
            if (req.invoiceNumber && billShortNumbers.has(req.invoiceNumber)) return;

            const patName = req.patientName || 'Patient';
            const uhid = req.patientId ? req.patientId.slice(-6).toUpperCase() : '—';

            const isIpReq = rType === 'ADMISSION_ADVANCE' || rType === 'ADVANCE' || rType === 'IP_BILL' || rType === 'IP_FINAL_BILL' || Boolean(req.admissionId && ['DIAGNOSTIC', 'TREATMENT', 'PROCEDURE'].includes(rType));
            const isOpReq = !isIpReq && ['NEW_PATIENT', 'CONSULTATION', 'OP_VISIT', 'OP_REGISTRATION', 'DIAGNOSTIC', 'TREATMENT', 'PROCEDURE'].includes(rType);

            if (isIpReq) {
                addToBreakdown(ipCollectionBreakdown, amt, req.paymentMode);
                const isAdv = rType === 'ADMISSION_ADVANCE' || rType === 'ADVANCE';
                addToBreakdown(isAdv ? serviceBreakdown.ipAdvances : serviceBreakdown.ipSettlementAndTests, amt, req.paymentMode);
                if (amt > 0) {
                    transactions.push({
                        id: req.id,
                        receiptNo: req.requestNumber || req.invoiceNumber || `REQ-${req.id.slice(-5)}`,
                        date: req.confirmedAt || req.createdAt,
                        patientName: patName,
                        uhid,
                        type: 'IP',
                        category: isAdv ? 'IP Advance Deposit' : (req.notes || 'IP Final / Stay Billing'),
                        paymentMode: String(req.paymentMode || 'CASH'),
                        amount: amt,
                    });
                }
            } else if (isOpReq) {
                addToBreakdown(opCollectionBreakdown, amt, req.paymentMode);
                const isDiagOrTx = ['DIAGNOSTIC', 'TREATMENT', 'PROCEDURE'].includes(rType);
                addToBreakdown(isDiagOrTx ? serviceBreakdown.opInvestigations : serviceBreakdown.opRegAndConsult, amt, req.paymentMode);
                if (amt > 0) {
                    transactions.push({
                        id: req.id,
                        receiptNo: req.requestNumber || req.invoiceNumber || `REQ-${req.id.slice(-5)}`,
                        date: req.confirmedAt || req.createdAt,
                        patientName: patName,
                        uhid,
                        type: 'OP',
                        category: isDiagOrTx ? (req.notes || 'OP Investigation / Treatment') : (rType === 'NEW_PATIENT' ? 'OP Registration Fee' : 'OP Registration & Consultation'),
                        paymentMode: String(req.paymentMode || 'CASH'),
                        amount: amt,
                    });
                }
            }
        });

        transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        await ensureDailyExpensesTable();
        const expenseRows = await prisma.$queryRaw<any[]>`
            SELECT id, givenTo, amount, expenseDate, purpose, paymentType, createdBy, createdAt
            FROM daily_expenses
            WHERE expenseDate >= ${startDateTime}
              AND expenseDate <= ${endDateTime}
            ORDER BY expenseDate DESC
        `.catch(() => []);

        const expenses = (expenseRows || []).map((row) => ({
            id: row.id,
            givenTo: row.givenTo,
            amount: Number(row.amount || 0),
            expenseDate: row.expenseDate,
            purpose: row.purpose,
            paymentType: String(row.paymentType || 'CASH').toUpperCase(),
            createdBy: row.createdBy || '',
        }));

        const expensesSummary = {
            total: 0,
            cash: 0,
            upi: 0,
            card: 0,
            bankTransfer: 0,
            count: expenses.length,
        };
        expenses.forEach((exp) => {
            expensesSummary.total += exp.amount;
            if (exp.paymentType === 'CASH') expensesSummary.cash += exp.amount;
            else if (exp.paymentType === 'UPI') expensesSummary.upi += exp.amount;
            else if (exp.paymentType === 'CARD') expensesSummary.card += exp.amount;
            else expensesSummary.bankTransfer += exp.amount;
        });

        return NextResponse.json({
            success: true,
            data: {
                visits,
                transactions,
                expenses,
                summary: {
                    grandTotal,
                    paymentModeTotals,
                    medicineFeesBreakdown,
                    consultationFeesBreakdown,
                    othersBreakdown,
                    opCollectionBreakdown,
                    ipCollectionBreakdown,
                    serviceBreakdown,
                    expensesSummary,
                    netCollectionTotal: grandTotal - expensesSummary.total,
                    totalVisits: visits.length,
                    totalItems: billingItems.length,
                    totalTransactions: transactions.length,
                },
            },
        });
    } catch (error: any) {
        console.error('Error fetching daily collection:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch daily collection',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'FRONT_DESK', 'RECEPTIONIST']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
