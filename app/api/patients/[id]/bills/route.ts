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
        const searchParams = request.nextUrl.searchParams;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50), 100);
        const skip = (page - 1) * limit;

        const [bills, totalBills, cashierRequests, billAgg, paidBillAgg, unpaidBillAgg, pendingCashierAgg] = await Promise.all([
            prisma.bill.findMany({
                where: { patientId },
                orderBy: { billDate: 'desc' },
                skip,
                take: limit,
                include: {
                    items: {
                        select: {
                            id: true,
                            description: true,
                            quantity: true,
                            unitPrice: true,
                            amount: true,
                            paymentMode: true,
                        }
                    },
                    payments: {
                        select: {
                            id: true,
                            paymentId: true,
                            paymentDate: true,
                            amount: true,
                            paymentMode: true,
                            transactionReference: true,
                        }
                    },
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
            prisma.bill.count({ where: { patientId } }),
            prisma.cashierPaymentRequest.findMany({
                where: {
                    patientId: { in: [patient.id, patient.patientId] }
                },
                orderBy: { createdAt: 'desc' },
                take: limit,
                select: {
                    id: true,
                    requestNumber: true,
                    requestType: true,
                    amount: true,
                    status: true,
                    paymentMode: true,
                    invoiceNumber: true,
                    createdAt: true,
                }
            }),
            prisma.bill.aggregate({
                where: { patientId },
                _sum: { totalAmount: true, advancePaid: true, balanceAmount: true }
            }),
            prisma.bill.aggregate({
                where: { patientId, paymentStatus: { in: ['PAID', 'paid'] } },
                _sum: { totalAmount: true }
            }),
            prisma.bill.aggregate({
                where: { patientId, NOT: { paymentStatus: { in: ['PAID', 'paid'] } } },
                _sum: { balanceAmount: true, advancePaid: true }
            }),
            prisma.cashierPaymentRequest.aggregate({
                where: {
                    patientId: { in: [patient.id, patient.patientId] },
                    status: 'PENDING'
                },
                _sum: { amount: true }
            })
        ]);

        const formattedBills = bills.map(b => {
            const isPaid = b.paymentStatus === 'PAID' || b.paymentStatus === 'paid';
            const tot = Number(b.totalAmount || 0);
            const adv = Number(b.advancePaid || 0);
            const recordedPayments = Number(b.payments.reduce((acc, p) => acc + Number(p.amount || 0), 0));
            const paid = isPaid ? Math.max(tot, recordedPayments || adv) : (recordedPayments || adv);
            const bal = isPaid ? 0 : Math.max(0, Number(b.balanceAmount ?? (tot - paid)));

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

        const totalBilled = Number(billAgg._sum.totalAmount || 0);
        const totalPaid = Number(paidBillAgg._sum.totalAmount || 0) + Number(unpaidBillAgg._sum.advancePaid || 0);
        const outstandingAmount = Math.max(0, Number(unpaidBillAgg._sum.balanceAmount || 0));
        const pendingCashierTotal = Number(pendingCashierAgg._sum.amount || 0);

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
            },
            pagination: {
                page,
                limit,
                total: totalBills,
                totalPages: Math.ceil(totalBills / limit)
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
