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

        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: idOrPatientId },
                    { patientId: idOrPatientId }
                ]
            },
            select: { id: true, patientId: true, firstName: true, lastName: true }
        });

        if (!patient) {
            return NextResponse.json({ success: false, error: 'Patient not found' }, { status: 404 });
        }

        const searchParams = request.nextUrl.searchParams;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50), 100);
        const skip = (page - 1) * limit;

        const [admissions, totalAdmissions] = await Promise.all([
            prisma.admission.findMany({
                where: { patientId: patient.id },
                orderBy: { admissionDate: 'desc' },
                skip,
                take: limit,
                include: {
                    doctor: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            specialization: true,
                            employeeCode: true
                        }
                    },
                    bills: {
                        select: {
                            id: true,
                            billNumber: true,
                            billDate: true,
                            totalAmount: true,
                            advancePaid: true,
                            balanceAmount: true,
                            netAmount: true,
                            paymentStatus: true,
                            paymentMode: true
                        }
                    },
                    dischargeSummaries: {
                        select: {
                            id: true,
                            dischargeDate: true,
                            dischargeCondition: true,
                            finalDiagnosis: true,
                            treatmentSummary: true,
                            followUpInstructions: true,
                            dischargeMedications: true
                        }
                    },
                    _count: {
                        select: {
                            observations: true,
                            diagnosticOrders: true,
                            ipMedications: true,
                            ipProcedures: true,
                            nursingNotes: true,
                            doctorNotes: true
                        }
                    }
                }
            }),
            prisma.admission.count({ where: { patientId: patient.id } })
        ]);

        // Also resolve room & ward details for roomNumbers
        const roomNumbers = [...new Set(admissions.map(a => a.roomNumber).filter(Boolean))];
        const rooms = roomNumbers.length > 0 ? await prisma.room.findMany({
            where: { roomNumber: { in: roomNumbers } },
            select: {
                roomNumber: true,
                roomType: true,
                ward: { select: { wardName: true } }
            }
        }) : [];

        const roomMap = new Map<string, { wardName: string; roomType: string }>();
        rooms.forEach(r => {
            roomMap.set(r.roomNumber, {
                wardName: r.ward?.wardName || 'Inpatient Ward',
                roomType: r.roomType || 'Standard'
            });
        });

        const formatted = admissions.map(adm => {
            const isActive = adm.status.toLowerCase() === 'admitted' && !adm.dischargeDate;
            const startDate = new Date(adm.admissionDate);
            const endDate = adm.dischargeDate ? new Date(adm.dischargeDate) : new Date();

            const diffTime = Math.max(0, endDate.getTime() - startDate.getTime());
            const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

            let stayDuration = `${diffDays} Day${diffDays > 1 ? 's' : ''}`;
            if (diffDays >= 30) {
                const months = Math.floor(diffDays / 30);
                const remDays = diffDays % 30;
                stayDuration = remDays > 0 ? `${months} mo, ${remDays} days` : `${months} month${months > 1 ? 's' : ''}`;
            }

            // Total billing
            let totalBilled = 0;
            let totalPaid = 0;
            let totalDue = 0;
            adm.bills.forEach(b => {
                totalBilled += Number(b.totalAmount || 0);
                totalPaid += Number(b.advancePaid || 0);
                totalDue += Number(b.balanceAmount || 0);
            });

            const billStatus = totalBilled > 0
                ? (totalDue <= 0 ? 'PAID' : (totalPaid > 0 ? 'PARTIAL' : 'PENDING'))
                : 'NO_BILL';

            const roomInfo = roomMap.get(adm.roomNumber);

            const doctorName = adm.doctor
                ? `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName || ''}`.trim()
                : null;

            return {
                id: adm.id,
                admissionNumber: `ADM-${adm.id.slice(0, 6).toUpperCase()}`,
                status: adm.status.toLowerCase(),
                isActive,
                statusLabel: isActive ? 'Active Inpatient' : 'Discharged',
                admissionDate: adm.admissionDate,
                dischargeDate: adm.dischargeDate || null,
                expectedDischargeDate: adm.expectedDischargeDate || null,
                stayDuration,
                stayDays: diffDays,
                roomNumber: adm.roomNumber || 'General',
                bedNumber: adm.bedNumber || 'General',
                wardName: roomInfo?.wardName || 'Inpatient Care Unit',
                roomType: roomInfo?.roomType || 'Standard Room',
                admissionType: adm.admissionType || 'REGULAR',
                diagnosis: adm.diagnosis || adm.chiefComplaint || 'General Inpatient Care',
                chiefComplaint: adm.chiefComplaint || null,
                notes: adm.notes || null,
                surgeryPackageName: adm.surgeryPackageName || null,
                surgeryPackagePrice: adm.surgeryPackagePrice ? Number(adm.surgeryPackagePrice) : null,
                doctor: doctorName ? {
                    id: adm.doctor?.id,
                    name: doctorName,
                    specialization: adm.doctor?.specialization || 'Attending Physician',
                    code: adm.doctor?.employeeCode || null
                } : null,
                billing: {
                    totalBilled: Math.round(totalBilled),
                    totalPaid: Math.round(totalPaid),
                    totalDue: Math.round(totalDue),
                    billStatus,
                    billsCount: adm.bills.length,
                    bills: adm.bills
                },
                counts: {
                    observations: adm._count.observations,
                    diagnosticOrders: adm._count.diagnosticOrders,
                    medications: adm._count.ipMedications,
                    procedures: adm._count.ipProcedures,
                    nursingNotes: adm._count.nursingNotes,
                    doctorNotes: adm._count.doctorNotes
                },
                dischargeSummary: adm.dischargeSummaries[0] || null
            };
        });

        const activeCount = formatted.filter(a => a.isActive).length;
        const dischargedCount = formatted.filter(a => !a.isActive).length;

        return NextResponse.json({
            success: true,
            data: formatted,
            counts: {
                total: totalAdmissions,
                active: activeCount,
                discharged: dischargedCount
            },
            pagination: {
                page,
                limit,
                total: totalAdmissions,
                totalPages: Math.ceil(totalAdmissions / limit)
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient admissions:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch admissions' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
