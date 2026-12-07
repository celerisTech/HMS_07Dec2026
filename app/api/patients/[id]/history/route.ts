import { withAuth } from '@/lib/api-auth';
// app/api/patients/[id]/history/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const patientId = params.id;
        const { searchParams } = new URL(request.url);
        const limitParam = parseInt(searchParams.get('limit') || '20', 10);
        const limit = Math.min(Math.max(limitParam, 1), 100);

        // Fetch patient to ensure they exist
        const patient = await prisma.patient.findUnique({
            where: { id: patientId },
            select: { id: true, firstName: true, lastName: true, patientId: true }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        // Fetch all OP Visits for the patient with full context
        const visits = await prisma.oPVisit.findMany({
            where: { patientId },
            take: limit,
            orderBy: { visitDate: 'desc' },
            include: {
                doctor: {
                    select: {
                        firstName: true,
                        lastName: true,
                        specialization: true,
                    }
                },
                prescriptions: {
                    include: {
                        items: true
                    }
                },
                diagnosticOrders: { select: { id: true, items: { select: { id: true, cost: true, status: true } } } },
                bills: {
                    include: {
                        items: true,
                        payments: true
                    }
                }
            }
        });

        // Fetch all IP Admissions for the patient
        const admissions = await prisma.admission.findMany({
            where: { patientId },
            take: limit,
            orderBy: { admissionDate: 'desc' },
            include: {
                doctor: {
                    select: {
                        firstName: true,
                        lastName: true,
                        specialization: true,
                    }
                },
                nursingNotes: {
                    orderBy: { createdAt: 'desc' }
                },
                ipMedications: {
                    include: {
                        administrations: true
                    }
                },
                ipProcedures: true,
                diagnosticOrders: { select: { id: true, items: { select: { id: true, cost: true, status: true } } } },
                bills: {
                    include: {
                        items: true,
                        payments: true
                    }
                },
                dischargeSummaries: true
            }
        });

        // Also fetch bills for the patient (including standalone ones like Registration Fees)
        const bills = await prisma.bill.findMany({
            where: { patientId },
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                items: true,
                payments: true
            }
        });

        // Fetch PENDING and PAID cashier payment requests
        const cashierRequests = await prisma.cashierPaymentRequest.findMany({
            where: { 
                OR: [
                    { patientId: patientId },
                    { patientId: patient.patientId }
                ],
                status: { in: ['PENDING', 'PAID'] }
            },
            take: limit * 2,
            orderBy: { createdAt: 'desc' }
        });

        const pendingRequests = cashierRequests.filter((r: any) => r.status === 'PENDING');
        const paidRequests = cashierRequests.filter((r: any) => r.status === 'PAID');

        // Calculate estimate for active admission if any
        let activeAdmissionEstimate = null;
        const activeAdmission = admissions.find(a => !a.dischargeDate && a.status === 'admitted');

        if (activeAdmission) {
            try {
                // Simplified calculation logic for the history summary
                const admissionDate = new Date(activeAdmission.admissionDate);
                const endDate = new Date();
                const days = Math.max(1, Math.ceil((endDate.getTime() - admissionDate.getTime()) / (1000 * 60 * 60 * 24)));
                
                // Get ward rate
                const ward = await prisma.ward.findFirst({
                    where: {
                        rooms: {
                            some: {
                                roomNumber: activeAdmission.roomNumber
                            }
                        }
                    }
                });
                const dailyRate = ward ? Number(ward.dailyRoomCharge) : 0;
                const roomCharges = days * dailyRate;

                // Add up other charges
                const procedureCharges = activeAdmission.ipProcedures.reduce((sum, p) => sum + (Number(p.cost) || 0), 0);
                const medicationCharges = activeAdmission.ipMedications.reduce((sum, m) => sum + (Number(m.cost) || 0), 0);
                
                // Diagnostics
                const diagnosticCharges = activeAdmission.diagnosticOrders.reduce((sum, order) => {
                    return sum + order.items.reduce((itemSum, item) => itemSum + (Number(item.cost) || 0), 0);
                }, 0);

                activeAdmissionEstimate = {
                    admissionId: activeAdmission.id,
                    days,
                    dailyRate,
                    roomCharges,
                    procedureCharges,
                    medicationCharges,
                    diagnosticCharges,
                    totalEstimated: roomCharges + procedureCharges + medicationCharges + diagnosticCharges
                };
            } catch (calcError) {
                console.error('Error calculating active admission estimate:', calcError);
            }
        }

        return NextResponse.json({
            success: true,
            data: {
                patient,
                visits,
                admissions,
                bills,
                pendingRequests,
                paidRequests,
                activeAdmissionEstimate,
                summary: {
                    totalVisits: visits.length,
                    totalAdmissions: admissions.length,
                    lastVisit: visits[0]?.visitDate || null,
                    lastAdmission: admissions[0]?.admissionDate || null,
                    pendingBillingAmount: pendingRequests.reduce((sum: number, r: any) => sum + Number(r.amount), 0)
                }
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient history:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch patient history' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
