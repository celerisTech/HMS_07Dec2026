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
        const searchParams = request.nextUrl.searchParams;
        const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const skip = (page - 1) * limit;

        // Resolve patient UUID
        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: idOrPatientId },
                    { patientId: idOrPatientId }
                ]
            },
            select: { id: true }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const patientId = patient.id;

        const [total, visits] = await Promise.all([
            prisma.oPVisit.count({ where: { patientId } }),
            prisma.oPVisit.findMany({
                where: { patientId },
                orderBy: { visitDate: 'desc' },
                skip,
                take: limit,
                include: {
                    doctor: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            specialization: true
                        }
                    },
                    prescriptions: {
                        include: {
                            items: true
                        }
                    },
                    diagnosticOrders: {
                        select: {
                            id: true,
                            items: {
                                select: {
                                    id: true
                                }
                            }
                        }
                    },
                    bills: {
                        include: {
                            payments: true
                        }
                    },
                    eyeExam: true,
                    opticalRx: true
                }
            })
        ]);

        const formattedVisits = visits.map(v => {
            const docName = v.doctor ? `Dr. ${v.doctor.firstName} ${v.doctor.lastName || ''}`.trim() : 'Attending Consultant';
            return {
                id: v.id,
                visitNumber: `OP-${v.tokenNumber || v.id.slice(0, 6).toUpperCase()}`,
                visitDate: v.visitDate,
                tokenNumber: v.tokenNumber,
                status: v.status,
                currentStation: v.currentStation || 'REGISTRATION',
                visitType: v.visitType,
                chiefComplaint: v.chiefComplaint,
                diagnosis: v.diagnosis,
                notes: v.notes,
                vitals: {
                    bloodPressure: v.bloodPressure,
                    pulseRate: v.pulseRate,
                    temperature: v.temperature,
                    saturation: v.saturation,
                    weight: v.weight,
                    height: v.height
                },
                doctor: {
                    id: v.doctorId,
                    name: docName,
                    specialization: v.doctor?.specialization || 'Consultant'
                },
                prescriptionsCount: v.prescriptions.reduce((acc, p) => acc + (p.items?.length || 0), 0),
                prescriptions: v.prescriptions,
                diagnosticOrdersCount: v.diagnosticOrders.reduce((acc, d) => acc + (d.items?.length || 0), 0),
                diagnosticOrders: v.diagnosticOrders,
                bills: v.bills.map(b => ({
                    id: b.id,
                    billNumber: b.billNumber,
                    billType: b.billType,
                    billDate: b.billDate,
                    totalAmount: Number(b.totalAmount || 0),
                    balanceAmount: Number(b.balanceAmount || 0),
                    paymentStatus: b.paymentStatus,
                    paymentsCount: b.payments?.length || 0
                })),
                hasEyeExam: !!v.eyeExam,
                hasOpticalRx: !!v.opticalRx,
                createdAt: v.createdAt
            };
        });

        return NextResponse.json({
            success: true,
            data: formattedVisits,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasMore: skip + visits.length < total
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient visits:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to fetch patient visits',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
