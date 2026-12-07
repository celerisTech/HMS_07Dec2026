import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const idOrPatientId = params.id;

        // Resolve patient
        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: idOrPatientId },
                    { patientId: idOrPatientId }
                ]
            },
            select: { id: true, patientId: true }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const patientId = patient.id;

        const [bills, cashierRequests] = await Promise.all([
            prisma.bill.findMany({
                where: { patientId },
                orderBy: { billDate: 'desc' },
                include: {
                    items: true,
                    payments: true,
                    opVisit: {
                        select: {
                            id: true,
                            tokenNumber: true,
                            doctor: {
                                select: { firstName: true, lastName: true }
                            }
                        }
                    }
                }
            }),

            prisma.cashierPaymentRequest.findMany({
                where: {
                    OR: [
                        { patientId: patient.id },
                        { patientId: patient.patientId }
                    ]
                },
                orderBy: { createdAt: 'desc' },
                take: 50
            })
        ]);

        let totalBilled = 0;
        let totalPaid = 0;
        let outstandingAmount = 0;

        const formattedBills = bills.map(b => {
            const isPaid = b.paymentStatus === 'PAID' || b.paymentStatus === 'paid';
            const tot = Number(b.totalAmount || 0);
            const adv = Number(b.advancePaid || 0);
            const recordedPayments = Number(b.payments.reduce((acc, p) => acc + Number(p.amount || 0), 0));
            // When bill is marked PAID, paidAmount reflects the full bill total
            const paid = isPaid ? Math.max(tot, recordedPayments || adv) : (recordedPayments || adv);
            // When bill is marked PAID, balance due is strictly 0
            const bal = isPaid ? 0 : Math.max(0, Number(b.balanceAmount ?? (tot - paid)));

            totalBilled += tot;
            totalPaid += paid;
            if (!isPaid && bal > 0) {
                outstandingAmount += bal;
            }

            return {
                id: b.id,
                billNumber: b.billNumber,
                billType: b.billType,
                billDate: b.billDate,
                subtotal: Number(b.subtotal || 0),
                discountAmount: Number(b.discountAmount || 0),
                gstAmount: Number(b.gstAmount || 0),
                totalAmount: tot,
                balanceAmount: bal,
                advancePaid: adv,
                paidAmount: paid,
                paymentStatus: b.paymentStatus,
                paymentMode: b.paymentMode,
                doctor: b.opVisit?.doctor ? `Dr. ${b.opVisit.doctor.firstName} ${b.opVisit.doctor.lastName || ''}`.trim() : null,
                itemsCount: b.items.length,
                items: b.items.map(item => ({
                    id: item.id,
                    description: item.description,
                    quantity: item.quantity,
                    unitPrice: Number(item.unitPrice || 0),
                    totalPrice: Number(item.amount || (item.quantity * Number(item.unitPrice || 0))),
                    category: (item as any).itemType || item.paymentMode || 'SERVICE'
                })),
                payments: b.payments.map(p => ({
                    id: p.id,
                    paymentNumber: p.paymentId,
                    paymentDate: p.paymentDate,
                    amount: Number(p.amount || 0),
                    paymentMethod: p.paymentMode,
                    referenceNumber: p.transactionReference
                }))
            };
        });

        // Cashier pending total
        const pendingCashierTotal = cashierRequests
            .filter(r => r.status === 'PENDING')
            .reduce((acc, r) => acc + Number(r.amount || 0), 0);

        return NextResponse.json({
            success: true,
            data: {
                bills: formattedBills,
                cashierRequests: cashierRequests.map(r => ({
                    id: r.id,
                    requestNumber: r.requestNumber,
                    requestType: r.requestType,
                    amount: Number(r.amount || 0),
                    status: r.status,
                    paymentMode: r.paymentMode,
                    invoiceNumber: r.invoiceNumber,
                    createdAt: r.createdAt
                })),
                financials: {
                    totalBilled: Math.round(totalBilled),
                    totalPaid: Math.round(totalPaid),
                    outstandingAmount: Math.round(Math.max(outstandingAmount, pendingCashierTotal)),
                    pendingCashierTotal: Math.round(pendingCashierTotal)
                }
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient bills:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to fetch patient bills',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
