import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { patientService } from '@/lib/services/patient.service';
import { opVisitService } from '@/lib/services/op-visit.service';
import { createBillingReceiptVoucher, createBillingPaymentVoucher, isBillingVoucherPostingEnabled } from '@/lib/services/billing-ledger.service';
import { invalidateOpVisitsCache, invalidateOpStatsCache } from '@/lib/services/op-visit-cache';
import { serverCache } from '@/lib/services/server-cache.service';

function generateInvoiceNumber() {
    return 'INV-' + new Date().getTime().toString().slice(-6) + Math.floor(Math.random() * 1000).toString().padStart(3, '0');
}

function normalizePaymentMode(mode?: string | null, splits?: any[]): 'CASH' | 'CARD' | 'UPI' | 'NET_BANKING' | 'CHEQUE' | 'INSURANCE' {
    const validModes = ['CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE', 'INSURANCE'] as const;
    const cleanMode = (mode || '').toUpperCase().trim();
    if (validModes.includes(cleanMode as any)) {
        return cleanMode as any;
    }
    if (cleanMode === 'NEFT') return 'NET_BANKING';
    if (Array.isArray(splits) && splits.length > 0) {
        for (const s of splits) {
            const sm = (s.paymentMode || '').toUpperCase().trim();
            if (validModes.includes(sm as any)) return sm as any;
            if (sm === 'NEFT') return 'NET_BANKING';
        }
    }
    return 'CASH';
}

async function recordBillPayments(billId: string, billType: string, splitsList: any[], username?: string) {
    if (!splitsList || splitsList.length === 0) return;
    const validSplits = splitsList.filter((sp) => Number(sp.amount) > 0);
    if (validSplits.length === 0) return;
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    await Promise.all(validSplits.map(async (split, idx) => {
        try {
            const rand = Math.floor(Math.random() * 900 + 100);
            const paymentId = `PAY-${dateStr}-${Date.now().toString().slice(-4)}${idx}${rand}`;
            const validMode = normalizePaymentMode(split.paymentMode);
            await prisma.payment.create({
                data: {
                    paymentId,
                    billId,
                    billType: billType as any,
                    paymentDate: new Date(),
                    paymentMode: validMode as any,
                    amount: Number(split.amount),
                    transactionReference: split.reference || null,
                    notes: `Split payment of ₹${split.amount} via ${split.paymentMode}`,
                    receivedBy: username || 'Cashier'
                }
            });
        } catch (e) {
            console.error('Failed to create payment sub-record:', e);
        }
    }));
}

async function _hms_PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const { paymentMode, amount, ledgerId, splits } = body;

        if (!paymentMode && (!splits || splits.length === 0)) {
            return NextResponse.json({ success: false, error: 'Payment mode is required' }, { status: 400 });
        }

        const validBillPaymentMode = normalizePaymentMode(paymentMode, splits);

        const isSplitPayment = Array.isArray(splits) && splits.length > 1;
        const formattedPaymentMode = isSplitPayment
            ? splits.map((s: any) => `${s.paymentMode}: ₹${s.amount}`).join(' + ')
            : paymentMode;
        const splitsToRecord = isSplitPayment
            ? splits.map((s: any) => ({ ...s, paymentMode: normalizePaymentMode(s.paymentMode) }))
            : [{ paymentMode: validBillPaymentMode, amount: amount || 0, ledgerId, reference: null }];

        const paymentRequest = await prisma.cashierPaymentRequest.findUnique({
            where: { id: params.id }
        });

        if (!paymentRequest) {
            return NextResponse.json({ success: false, error: 'Payment request not found' }, { status: 404 });
        }

        if (paymentRequest.status === 'PAID') {
            return NextResponse.json({ success: false, error: 'Already paid' }, { status: 400 });
        }

        const invoiceNumber = generateInvoiceNumber();
        let resultingPatientId = paymentRequest.patientId;
        let createdVisitData: any = null; // populated for CONSULTATION type
        let updatedItemsDescription = paymentRequest.requestType.replace('_', ' ') + ' Fee';
        let finalAmount = paymentRequest.amount;

        // Use the amount from the cashier if provided and valid
        if (amount !== undefined && Number(amount) > 0) {
            finalAmount = Number(amount) as any;
        }

        // 1. If NEW_PATIENT, handle registration payment
        if (paymentRequest.requestType === 'NEW_PATIENT') {
            let patientDbId = paymentRequest.patientId;

            if (paymentRequest.opVisitData && !patientDbId) {
                const patientData = JSON.parse(paymentRequest.opVisitData);
                // remove registrationFee before creating patient just in case
                delete patientData.registrationFee;

                // Create patient (this also syncs to Billing Ledger)
                const result = await patientService.createPatient(patientData);
                if (!result.success || !result.data) {
                    return NextResponse.json({ success: false, error: 'Failed to create patient: ' + result.error }, { status: 500 });
                }
                resultingPatientId = (result.data as any).patientId;
                patientDbId = (result.data as any).id;
            }

            if (patientDbId) {
                // Generate IP/OP Bill for this patient
                const npBill = await prisma.bill.create({
                    data: {
                        billNumber: invoiceNumber,
                        billType: 'OP',
                        patientId: patientDbId,
                        subtotal: finalAmount,
                        cgstAmount: 0,
                        sgstAmount: 0,
                        gstAmount: 0,
                        totalAmount: finalAmount,
                        netAmount: finalAmount,
                        paymentStatus: 'PAID',
                        paymentMode: validBillPaymentMode,
                        createdBy: session.id,
                        items: {
                            create: [{
                                description: 'Registration Fee',
                                quantity: 1,
                                unitPrice: finalAmount,
                                amount: finalAmount,
                                paymentMode: validBillPaymentMode
                            }]
                        }
                    }
                });
                await recordBillPayments(npBill.id, 'OP', splitsToRecord, session.username);
            }
        }
        // 2. If CONSULTATION, handle OPVisit advancement
        else if (paymentRequest.requestType === 'CONSULTATION') {
            let visit;

            if (paymentRequest.opVisitId) {
                // Advance to CONSULTATION and load patient/doctor in one round-trip
                visit = await prisma.oPVisit.update({
                    where: { id: paymentRequest.opVisitId },
                    data: {
                        currentStation: 'CONSULTATION',
                        status: 'IN_PROGRESS'
                    },
                    include: {
                        patient: {
                            select: {
                                id: true, patientId: true, firstName: true, lastName: true,
                                phone: true, gender: true, dateOfBirth: true
                            }
                        },
                        doctor: {
                            select: {
                                id: true, employeeCode: true, firstName: true, lastName: true, specialization: true
                            }
                        }
                    }
                });
                invalidateOpVisitsCache();
                invalidateOpStatsCache();
                createdVisitData = visit;
            } else if (paymentRequest.opVisitData) {
                // Fallback for legacy requests or edge cases
                const visitData = JSON.parse(paymentRequest.opVisitData);
                const result = await opVisitService.createVisit({
                    ...visitData,
                    currentStation: 'CONSULTATION',
                    status: 'IN_PROGRESS'
                });
                if (!result.success || !result.data) {
                    return NextResponse.json({ success: false, error: 'Failed to create visit: ' + result.error }, { status: 500 });
                }
                visit = result.data as any;
                createdVisitData = await prisma.oPVisit.findUnique({
                    where: { id: visit.id },
                    include: {
                        patient: {
                            select: {
                                id: true, patientId: true, firstName: true, lastName: true,
                                phone: true, gender: true, dateOfBirth: true
                            }
                        },
                        doctor: {
                            select: {
                                id: true, employeeCode: true, firstName: true, lastName: true, specialization: true
                            }
                        }
                    }
                });
            }

            if (!visit) {
                return NextResponse.json({ success: false, error: 'Visit data missing' }, { status: 400 });
            }

            // Build itemized bill items (Consultation + Registration Fee if applicable)
            const billItems: any[] = [];
            if (paymentRequest.registrationFee && Number(paymentRequest.registrationFee) > 0) {
                const regFeeVal = Number(paymentRequest.registrationFee);
                const consultFeeVal = Number(finalAmount) - regFeeVal;
                if (consultFeeVal > 0) {
                    billItems.push({
                        description: `Consultation Fee - ${paymentRequest.doctorName || 'Doctor'}`,
                        quantity: 1,
                        unitPrice: consultFeeVal,
                        amount: consultFeeVal,
                        paymentMode: validBillPaymentMode
                    });
                }
                billItems.push({
                    description: 'New Patient Registration Fee',
                    quantity: 1,
                    unitPrice: regFeeVal,
                    amount: regFeeVal,
                    paymentMode: validBillPaymentMode
                });
            } else {
                billItems.push({
                    description: `Consultation Fee - ${paymentRequest.doctorName || 'Doctor'}`,
                    quantity: 1,
                    unitPrice: finalAmount,
                    amount: finalAmount,
                    paymentMode: validBillPaymentMode
                });
            }

            // Create bill
            const consBill = await prisma.bill.create({
                data: {
                    billNumber: invoiceNumber,
                    billType: 'OP',
                    patientId: (paymentRequest.patientId || visit.patientId) as string,
                    opVisitId: visit.id,
                    subtotal: finalAmount,
                    cgstAmount: 0,
                    sgstAmount: 0,
                    gstAmount: 0,
                    totalAmount: finalAmount,
                    netAmount: finalAmount,
                    paymentStatus: 'PAID',
                    paymentMode: validBillPaymentMode,
                    createdBy: session.id,
                    items: {
                        create: billItems
                    }
                }
            });
            await recordBillPayments(consBill.id, 'OP', splitsToRecord, session.username);
        }
        // 2b. If DOCTOR_CHANGE_EXTRA or DOCTOR_CHANGE_REFUND, settle the fee adjustment & update OP bill
        else if ((paymentRequest.requestType === 'DOCTOR_CHANGE_EXTRA' || paymentRequest.requestType === 'DOCTOR_CHANGE_REFUND') && paymentRequest.opVisitId) {
            const isRefund = paymentRequest.requestType === 'DOCTOR_CHANGE_REFUND';
            const billAmt = isRefund ? -Number(finalAmount) : Number(finalAmount);
            const itemDesc = isRefund
                ? `Consultation Fee Refund (Doctor Change) - ${paymentRequest.doctorName || 'Doctor'}`
                : `Consultation Fee Balance (Doctor Change) - ${paymentRequest.doctorName || 'Doctor'}`;

            let patientDbUuid = paymentRequest.patientId;
            if (!patientDbUuid) {
                const vRow = await prisma.oPVisit.findUnique({
                    where: { id: paymentRequest.opVisitId },
                    select: { patientId: true }
                });
                patientDbUuid = vRow?.patientId || null;
            }

            if (patientDbUuid) {
                const adjBill = await prisma.bill.create({
                    data: {
                        billNumber: invoiceNumber,
                        billType: 'OP',
                        patientId: patientDbUuid,
                        opVisitId: paymentRequest.opVisitId,
                        subtotal: billAmt,
                        cgstAmount: 0,
                        sgstAmount: 0,
                        gstAmount: 0,
                        totalAmount: billAmt,
                        netAmount: billAmt,
                        paymentStatus: 'PAID',
                        paymentMode: validBillPaymentMode,
                        createdBy: session.id,
                        items: {
                            create: [{
                                description: itemDesc,
                                quantity: 1,
                                unitPrice: billAmt,
                                amount: billAmt,
                                paymentMode: validBillPaymentMode
                            }]
                        }
                    }
                });
                if (!isRefund) {
                    await recordBillPayments(adjBill.id, 'OP', splitsToRecord, session.username);
                }
            }

            createdVisitData = await prisma.oPVisit.findUnique({
                where: { id: paymentRequest.opVisitId },
                include: {
                    patient: {
                        select: {
                            id: true, patientId: true, firstName: true, lastName: true,
                            phone: true, gender: true, dateOfBirth: true
                        }
                    },
                    doctor: {
                        select: {
                            id: true, employeeCode: true, firstName: true, lastName: true,
                            specialization: true, consultationFee: true
                        }
                    }
                }
            });
            invalidateOpVisitsCache();
            invalidateOpStatsCache();
            serverCache.invalidate(`op:visit:${paymentRequest.opVisitId}`);
        }
        // 3. If DIAGNOSTIC, mark DiagnosticOrder as PAID
        else if (paymentRequest.requestType === 'DIAGNOSTIC' && paymentRequest.opVisitId) {
            const [, , , order] = await Promise.all([
                prisma.diagnosticOrder.updateMany({
                    where: {
                        opVisitId: paymentRequest.opVisitId,
                        status: 'PENDING_PAYMENT'
                    },
                    data: { status: 'PAID' }
                }),
                prisma.diagnosticOrderItem.updateMany({
                    where: {
                        order: {
                            opVisitId: paymentRequest.opVisitId
                        }
                    },
                    data: { status: 'PENDING' }
                }),
                prisma.oPVisit.update({
                    where: { id: paymentRequest.opVisitId },
                    data: { currentStation: 'INVESTIGATION' }
                }),
                prisma.diagnosticOrder.findFirst({
                    where: { opVisitId: paymentRequest.opVisitId },
                    include: { items: true, patient: true }
                })
            ]);

            if (order) {
                resultingPatientId = order.patient.patientId;
                const diagBill = await prisma.bill.create({
                    data: {
                        billNumber: invoiceNumber,
                        billType: 'OP',
                        patientId: order.patientId,
                        opVisitId: order.opVisitId,
                        subtotal: finalAmount,
                        cgstAmount: 0,
                        sgstAmount: 0,
                        gstAmount: 0,
                        totalAmount: finalAmount,
                        netAmount: finalAmount,
                        paymentStatus: 'PAID',
                        paymentMode: validBillPaymentMode,
                        createdBy: session.id,
                        items: {
                            create: [{
                                description: 'Diagnostic Fee',
                                quantity: 1,
                                unitPrice: finalAmount,
                                amount: finalAmount,
                                paymentMode: validBillPaymentMode
                            }]
                        }
                    }
                });
                await recordBillPayments(diagBill.id, 'OP', splitsToRecord, session.username);
            }
        }
        // 4. If IP_BILL or IP_FINAL_BILL, mark the Bill as PAID and discharge the patient
        else if ((paymentRequest.requestType === 'IP_BILL' || paymentRequest.requestType === 'IP_FINAL_BILL') && (paymentRequest as any).admissionId) {
            const admissionId = (paymentRequest as any).admissionId;

            // Try to find if a bill already exists (unlikely if they skip the form, but possible)
            const existingBill = await prisma.bill.findFirst({
                where: { admissionId, billType: 'IP' }
            });

            if (existingBill) {
                // If it exists, just mark it paid
                await prisma.bill.update({
                    where: { id: existingBill.id },
                    data: {
                        paymentStatus: 'paid',
                        paymentMode: validBillPaymentMode,
                        balanceAmount: 0
                    }
                });
            } else {
                // AUTOMATE BILL CREATION: Since the user skips the manual form,
                // we create the bill record automatically using the estimation data.

                let billItems: any[] = [];
                let subtotalVal = Number(paymentRequest.amount); // fallback to requested amount

                if (paymentRequest.opVisitData) {
                    try {
                        const breakdown = JSON.parse(paymentRequest.opVisitData);
                        billItems = Object.entries(breakdown)
                            .filter(([, item]: [string, any]) => item.amount > 0)
                            .map(([, item]: [string, any]) => ({
                                description: item.description,
                                quantity: Number(item.quantity) || 1,
                                unitPrice: Number(item.unitPrice) || Number(item.amount),
                                amount: Number(item.amount)
                            }));

                        // Recalculate true subtotal from breakdown
                        const calculatedSubtotal = billItems.reduce((sum, it) => sum + it.amount, 0);
                        if (calculatedSubtotal > 0) subtotalVal = calculatedSubtotal;
                    } catch (e) {
                        console.error('Failed to parse bill items from opVisitData:', e);
                    }
                }

                // Fallback item if parsing failed
                if (billItems.length === 0) {
                    billItems.push({
                        description: 'IP Treatment Charges (Automated)',
                        quantity: 1,
                        unitPrice: subtotalVal,
                        amount: subtotalVal
                    });
                }

                // Fetch advances paid to set on the bill
                const advances = await prisma.cashierPaymentRequest.findMany({
                    where: { admissionId, requestType: 'ADMISSION_ADVANCE', status: 'PAID' }
                });
                const totalAdvance = advances.reduce((sum, a) => sum + Number(a.amount), 0);

                // Create the formal IP bill
                const ipBill = await prisma.bill.create({
                    data: {
                        billNumber: invoiceNumber,
                        billType: 'IP',
                        patientId: paymentRequest.patientId!,
                        admissionId: admissionId,
                        subtotal: subtotalVal,
                        cgstAmount: 0, // Automated bills default to 0 tax to maintain simple estimation parity
                        sgstAmount: 0,
                        gstAmount: 0,
                        totalAmount: subtotalVal,
                        advancePaid: totalAdvance,
                        balanceAmount: 0,
                        netAmount: subtotalVal,
                        paymentStatus: 'paid',
                        paymentMode: validBillPaymentMode,
                        createdBy: session.id,
                        items: {
                            create: billItems.map((item: any) => ({
                                ...item,
                                paymentMode: validBillPaymentMode
                            }))
                        }
                    }
                });
                await recordBillPayments(ipBill.id, 'IP', splitsToRecord, session.username);
            }

            // Always mark admission as discharged and free the bed in a transaction
            await prisma.$transaction(async (tx) => {
                const admission = await tx.admission.update({
                    where: { id: admissionId },
                    data: {
                        status: 'discharged',
                        dischargeDate: new Date(),
                    }
                });

                // Find and free up the bed based on room/bed numbers
                const rooms = await tx.room.findMany({
                    where: { roomNumber: admission.roomNumber },
                    include: { beds: true }
                });

                for (const room of rooms) {
                    const bed = room.beds.find(b => b.bedNumber === admission.bedNumber);
                    if (bed) {
                        await tx.bed.update({
                            where: { id: bed.id },
                            data: { status: 'CLEANING' }
                        });
                        break;
                    }
                }
            });
        }
        // 5. If ADMISSION_ADVANCE, it's just a payment record moving to PAID
        else if (paymentRequest.requestType === 'ADMISSION_ADVANCE') {
            // No additional record creation needed here as it's just an advance
            // The BillingTab will fetch it from the cashier requests table
        }
        // 6. If MEDICATION, update Celeris Billing's Sales Bill from Draft to Verified and deduct pharmacy stock
        else if (paymentRequest.requestType === 'MEDICATION') {
            try {
                let salesBillId: number | null = null;
                let salesBillNo: string | null = null;
                let opData: any = {};

                if (paymentRequest.opVisitData) {
                    try {
                        opData = JSON.parse(paymentRequest.opVisitData);
                        if (opData.salesBillId) salesBillId = Number(opData.salesBillId);
                        if (opData.salesBillNo) salesBillNo = String(opData.salesBillNo);
                    } catch (e) {
                        console.error('[Cashier Confirm] Failed to parse opVisitData:', e);
                    }
                }

                if (!salesBillId && paymentRequest.notes) {
                    const match = paymentRequest.notes.match(/Sales Bill:\s*([A-Za-z0-9-]+)/i);
                    if (match) salesBillNo = match[1];
                }

                if (salesBillId || salesBillNo) {
                    let billRows: any[] = [];
                    if (salesBillId) {
                        billRows = await prisma.$queryRawUnsafe(
                            `SELECT * FROM billing_sales_bills WHERE id = ? LIMIT 1`,
                            salesBillId
                        );
                    }
                    if ((!billRows || billRows.length === 0) && salesBillNo) {
                        billRows = await prisma.$queryRawUnsafe(
                            `SELECT * FROM billing_sales_bills WHERE sales_bill_no = ? LIMIT 1`,
                            salesBillNo
                        );
                    }

                    if (billRows && billRows.length > 0) {
                        const targetBill = billRows[0];
                        resultingPatientId = targetBill.customer_id ? String(targetBill.customer_id) : resultingPatientId;

                        // A. Update Sales Bill from Draft to Verified and payment_status to Completed
                        await prisma.$executeRawUnsafe(
                            `UPDATE billing_sales_bills SET
                                status = 'Verified',
                                payment_status = 'Completed',
                                paid_amount = grand_total,
                                payment_mode = ?,
                                invoice_date = CURDATE(),
                                sales_date = COALESCE(sales_date, CURDATE()),
                                updated_at = NOW()
                             WHERE id = ?`,
                            paymentMode,
                            targetBill.id
                        );

                        // B. Record payment into billing_sales_payments (11 columns matching 11 values)
                        await prisma.$executeRawUnsafe(
                            `INSERT INTO billing_sales_payments (
                                sales_bill_id, payment_date, amount, payment_amount, payment_mode,
                                ledger_id, reference_no, notes, collected_by, financial_year, business_id
                             ) VALUES (?, CURDATE(), ?, ?, ?, ?, ?, 'Collected at Cashier Counter', ?, ?, ?)`,
                            targetBill.id,
                            Number(finalAmount),
                            Number(finalAmount),
                            paymentMode,
                            ledgerId ? Number(ledgerId) : null,
                            invoiceNumber,
                            session.username || 'Cashier',
                            targetBill.financial_year || '2026-27',
                            targetBill.business_id || 239
                        );

                        // C. Deduct Stock for all items in billing_sales_items
                        const billItems: any[] = await prisma.$queryRawUnsafe(
                            `SELECT si.*, i.is_stock_item, u.conversion_factor, u.unit_name as u_name
                             FROM billing_sales_items si
                             LEFT JOIN billing_items i ON si.item_id = i.id
                             LEFT JOIN billing_units u ON si.unit_id = u.id
                             WHERE si.sales_bill_id = ?`,
                            targetBill.id
                        );

                        for (const it of billItems) {
                            if (it.item_id) {
                                const rawQty = Number(it.quantity || 0) + Number(it.free_quantity || 0);
                                const factor = Number(it.conversion_factor) > 1 ? Number(it.conversion_factor) : 1;
                                const isStrip = it.pharma_unit_type === 'strips' || (!it.pharma_unit_type && String(it.unit_name || '').toLowerCase().includes('strip'));
                                const multiplier = isStrip ? factor : 1;
                                const deductQty = rawQty * multiplier;

                                // 1. Deduct master stock (clamped to non-negative)
                                await prisma.$executeRawUnsafe(
                                    `UPDATE billing_items SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) WHERE id = ?`,
                                    deductQty, it.item_id
                                ).catch(() => { });

                                // 2. Deduct godown stock if specified
                                if (it.godown_id) {
                                    await prisma.$executeRawUnsafe(
                                        `UPDATE billing_godown_stock SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) 
                                         WHERE business_id = ? AND item_id = ? AND godown_id = ?`,
                                        deductQty, targetBill.business_id || 239, it.item_id, it.godown_id
                                    ).catch(() => { });
                                }

                                // 3. Deduct branch stock (default to branch 1 if branch_id is null)
                                const billBranchId = targetBill.branch_id || 1;
                                await prisma.$executeRawUnsafe(
                                    `UPDATE billing_branch_stock SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) 
                                     WHERE business_id = ? AND branch_id = ? AND item_id = ?`,
                                    deductQty, targetBill.business_id || 239, billBranchId, it.item_id
                                ).catch(() => { });

                                // 4. Deduct batch stock
                                if (it.batch_id) {
                                    await prisma.$executeRawUnsafe(
                                        `UPDATE billing_item_batches SET current_stock = GREATEST(0, COALESCE(current_stock, 0) - ?) WHERE id = ?`,
                                        deductQty, it.batch_id
                                    ).catch(() => { });
                                } else {
                                    const batches: any[] = await prisma.$queryRawUnsafe(
                                        `SELECT id, current_stock FROM billing_item_batches 
                                         WHERE item_id = ? AND current_stock > 0 AND is_active = 1
                                         ORDER BY CASE WHEN expiry_date IS NOT NULL THEN 0 ELSE 1 END, expiry_date ASC, created_at ASC`,
                                        it.item_id
                                    );
                                    let rem = deductQty;
                                    for (const b of batches) {
                                        if (rem <= 0) break;
                                        const bDeduct = Math.min(rem, Number(b.current_stock));
                                        await prisma.$executeRawUnsafe(
                                            `UPDATE billing_item_batches SET current_stock = current_stock - ? WHERE id = ?`,
                                            bDeduct, b.id
                                        );
                                        rem -= bDeduct;
                                    }
                                }
                            }
                        }

                        // D. Advance OP Visit if linked
                        if (paymentRequest.opVisitId) {
                            await prisma.oPVisit.update({
                                where: { id: paymentRequest.opVisitId },
                                data: { status: 'COMPLETED' }
                            }).catch(() => { });
                        }

                        // E. Create formal HMS bill record with patient UUID
                        let patientDbUuid: string | null = null;
                        if (paymentRequest.patientId) {
                            const pRow = await prisma.patient.findFirst({
                                where: { OR: [{ id: paymentRequest.patientId }, { patientId: paymentRequest.patientId }] },
                                select: { id: true }
                            });
                            if (pRow) patientDbUuid = pRow.id;
                        }

                        if (patientDbUuid) {
                            try {
                                await prisma.bill.create({
                                    data: {
                                        billNumber: invoiceNumber,
                                        billType: 'OP',
                                        patientId: patientDbUuid,
                                        opVisitId: paymentRequest.opVisitId || null,
                                        prescriptionId: targetBill.prescription_id || null,
                                        subtotal: finalAmount,
                                        cgstAmount: Number(targetBill.cgst_amount || 0),
                                        sgstAmount: Number(targetBill.sgst_amount || 0),
                                        gstAmount: Number(targetBill.total_gst || 0),
                                        totalAmount: finalAmount,
                                        netAmount: finalAmount,
                                        paymentStatus: 'PAID',
                                        paymentMode: validBillPaymentMode,
                                        createdBy: session.id,
                                        items: {
                                            create: (opData.items || []).map((it: any) => ({
                                                description: it.name || it.item_name || 'Medication',
                                                quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
                                                unitPrice: Number(it.rate || it.selling_price || 0),
                                                amount: Number(it.total || it.total_amount || 0),
                                                paymentMode: validBillPaymentMode
                                            }))
                                        }
                                    }
                                });
                            } catch (billErr) {
                                console.error('[Cashier Confirm] Non-fatal: bill creation error:', billErr);
                            }
                        }

                        console.log(`[Cashier Confirm] Sales Bill ${targetBill.sales_bill_no} (ID: ${targetBill.id}) marked as Verified/Completed and stock deducted!`);
                    }
                }
            } catch (medErr) {
                console.error('[Cashier Confirm] Error in medication sales bill sync:', medErr);
            }
        }

        // 4. Update the CashierPaymentRequest
        const baseNotes = paymentRequest.requestType === 'CONSULTATION'
            ? (paymentRequest.registrationFee && Number(paymentRequest.registrationFee) > 0
                ? `Consultation Fee (₹${Math.max(0, Number(finalAmount) - Number(paymentRequest.registrationFee))}) + Registration Fee (₹${Number(paymentRequest.registrationFee)})`
                : `Consultation Fee (₹${Number(finalAmount)})`)
            : paymentRequest.notes;

        const updatedRequest = await prisma.cashierPaymentRequest.update({
            where: { id: params.id },
            data: {
                status: 'PAID',
                paymentMode: formattedPaymentMode,
                amount: finalAmount,
                confirmedBy: session.username,
                confirmedAt: new Date(),
                invoiceNumber,
                notes: isSplitPayment
                    ? (baseNotes ? `${baseNotes}\n` : '') + `[Split: ${splits.map((s: any) => `${s.paymentMode}: ₹${s.amount}${s.reference ? ` (Ref: ${s.reference})` : ''}`).join(', ')}]`
                    : baseNotes
            }
        });

        // Automatically create Receipt Voucher in Celeris Billing's Voucher Repository (only if enabled in Hospital Settings)
        let voucherResult: any = null;
        try {
            const voucherEnabled = await isBillingVoucherPostingEnabled();
            if (voucherEnabled) {
            // Build detailed narration for Celeris Billing's Narrative Log
            const requestTypeLabels: Record<string, string> = {
                NEW_PATIENT: 'New Patient Registration Fees',
                CONSULTATION: 'Consultation Fees',
                DIAGNOSTICS: 'Diagnostics Fees',
                MEDICATION: 'Medication Fees',
                ADMISSION_ADVANCE: 'Admission Advance Fees',
                IP_ADMISSION: 'IP Admission Fees'
            };
            let feeName = requestTypeLabels[paymentRequest.requestType] || `${paymentRequest.requestType.replace(/_/g, ' ')} Fee`;

            // If Consultation includes a merged registration fee, provide a clear fee breakdown
            if (paymentRequest.requestType === 'CONSULTATION' && paymentRequest.registrationFee && Number(paymentRequest.registrationFee) > 0) {
                const regFeeVal = Number(paymentRequest.registrationFee);
                const consultFeeVal = Number(finalAmount) - regFeeVal;
                feeName = `Consultation (₹${consultFeeVal}) + Registration (₹${regFeeVal})`;
            }

            // Determine IP vs OP tag for the narrative log
            let patientTag = '[OP]';
            if (paymentRequest.admissionId) {
                try {
                    const adm = await prisma.admission.findUnique({
                        where: { id: paymentRequest.admissionId },
                        select: { bedNumber: true, roomNumber: true }
                    });
                    patientTag = adm?.bedNumber ? `[IP - Bed ${adm.bedNumber}]` : '[IP]';
                } catch (_) {
                    patientTag = '[IP]';
                }
            } else if (
                paymentRequest.requestType === 'ADMISSION_ADVANCE' ||
                paymentRequest.requestType === 'IP_ADMISSION' ||
                paymentRequest.requestType === 'IP_FINAL_BILL'
            ) {
                patientTag = '[IP]';
            } else if (paymentRequest.opVisitId || paymentRequest.requestType === 'NEW_PATIENT' || paymentRequest.requestType === 'CONSULTATION') {
                patientTag = '[OP]';
            } else {
                // For MEDICATION, DIAGNOSTICS, etc., check if patient is currently an active admitted IP
                const targetPatientId = paymentRequest.patientId || resultingPatientId;
                if (targetPatientId) {
                    try {
                        const activeAdm = await prisma.admission.findFirst({
                            where: {
                                OR: [
                                    { patientId: targetPatientId },
                                    { patient: { patientId: targetPatientId } }
                                ],
                                status: 'admitted'
                            },
                            select: { bedNumber: true, roomNumber: true }
                        });
                        if (activeAdm) {
                            patientTag = activeAdm.bedNumber ? `[IP - Bed ${activeAdm.bedNumber}]` : '[IP]';
                        } else {
                            patientTag = '[OP]';
                        }
                    } catch (_) {
                        patientTag = '[OP]';
                    }
                }
            }

            let patientUhid = resultingPatientId || paymentRequest.patientId;
            if (patientUhid && patientUhid.length > 20) {
                try {
                    const pRecord = await prisma.patient.findFirst({
                        where: { OR: [{ id: patientUhid }, { patientId: patientUhid }] },
                        select: { patientId: true }
                    });
                    if (pRecord?.patientId) {
                        patientUhid = pRecord.patientId;
                    }
                } catch (_) { }
            }

            const patientDisplay = patientUhid
                ? `${paymentRequest.patientName || 'Patient'} (${patientUhid})`
                : (paymentRequest.patientName || 'Patient');

            const narrationParts: string[] = [`${patientTag} ${feeName}`, patientDisplay];

            // If Consultation and doctor info is available, include doctor details
            const docName = createdVisitData?.doctor
                ? `Dr. ${createdVisitData.doctor.firstName} ${createdVisitData.doctor.lastName || ''}`.trim()
                : (paymentRequest.doctorName ? paymentRequest.doctorName.trim() : null);

            if (docName && !narrationParts.includes(docName)) {
                narrationParts.push(docName);
            }

            const detailedNarration = narrationParts.join(' | ');
            if (paymentRequest.requestType === 'DOCTOR_CHANGE_REFUND') {
                // Refund paid out to patient — do not record as a receipt voucher
                voucherResult = null;
            } else if (paymentRequest.requestType === 'ASSET_MAINTENANCE') {
                voucherResult = await createBillingPaymentVoucher({
                    assetId: paymentRequest.assetId || '',
                    amount: Number(finalAmount),
                    paymentMode,
                    paymentLedgerId: ledgerId ? Number(ledgerId) : null,
                    serviceCompanyId: paymentRequest.supplierId,
                    serviceCompanyName: paymentRequest.ledgerName,
                    notes: paymentRequest.notes
                });
            } else if (isSplitPayment) {
                const createdVouchers = [];
                for (const split of splits) {
                    if (Number(split.amount) > 0) {
                        const vRes = await createBillingReceiptVoucher({
                            patientId: patientUhid || resultingPatientId || paymentRequest.patientId || undefined,
                            patientName: paymentRequest.patientName || 'Unknown Patient',
                            amount: Number(split.amount),
                            paymentMode: split.paymentMode,
                            ledgerId: split.ledgerId ? Number(split.ledgerId) : undefined,
                            referenceNumber: split.reference || invoiceNumber,
                            narration: `${detailedNarration} [Split: ${split.paymentMode} ₹${split.amount}${split.reference ? ` Ref: ${split.reference}` : ''}]`
                        });
                        if (vRes) createdVouchers.push(vRes);
                    }
                }
                voucherResult = createdVouchers.length > 0 ? createdVouchers[0] : null;
            } else {
                voucherResult = await createBillingReceiptVoucher({
                    patientId: patientUhid || resultingPatientId || paymentRequest.patientId || undefined,
                    patientName: paymentRequest.patientName || 'Unknown Patient',
                    amount: Number(finalAmount),
                    paymentMode,
                    ledgerId: ledgerId ? Number(ledgerId) : undefined,
                    referenceNumber: invoiceNumber,
                    narration: detailedNarration
                });
            }
            }
        } catch (vErr) {
            console.error('[Cashier Confirm] Error creating billing receipt voucher:', vErr);
        }

        if (paymentRequest.opVisitId) {
            invalidateOpVisitsCache();
            invalidateOpStatsCache();
            serverCache.invalidate(`op:visit:${paymentRequest.opVisitId}`);
            serverCache.invalidatePrefix('cashier:');
        }

        return NextResponse.json({
            success: true,
            data: updatedRequest,
            voucher: voucherResult,
            // Full visit included for CONSULTATION so cashier can show the token slip
            visit: createdVisitData,
            splits: isSplitPayment ? splits : null,
            invoice: {
                invoiceNumber,
                date: updatedRequest.confirmedAt,
                patientName: updatedRequest.patientName,
                patientId: resultingPatientId,
                items: [{
                    description: updatedRequest.requestType.replace('_', ' ') + ' Fee',
                    amount: parseFloat(updatedRequest.amount.toString())
                }],
                totalAmount: parseFloat(updatedRequest.amount.toString()),
                paymentMode: formattedPaymentMode,
                splits: isSplitPayment ? splits : null
            }
        });
    } catch (error) {
        console.error('Error confirming payment request:', error);
        return NextResponse.json({ success: false, error: 'Failed to confirm payment request' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
