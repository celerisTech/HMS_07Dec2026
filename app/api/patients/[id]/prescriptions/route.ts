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
            return NextResponse.json({ success: false, error: 'Patient not found' }, { status: 404 });
        }

        const patientId = patient.id;
        const searchParams = request.nextUrl.searchParams;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50), 100);
        const skip = (page - 1) * limit;

        // Run OP prescriptions, IP inpatient medications, and regular medications in parallel with bounded limits
        const [opPrescriptions, ipAdmissions, regularMedications] = await Promise.all([
            prisma.oPPrescription.findMany({
                where: {
                    opVisit: { patientId }
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
                include: {
                    items: {
                        select: {
                            id: true,
                            medicineName: true,
                            dosage: true,
                            frequency: true,
                            duration: true,
                            instructions: true,
                        }
                    },
                    opVisit: {
                        select: {
                            id: true,
                            tokenNumber: true,
                            visitDate: true,
                            doctor: {
                                select: { firstName: true, lastName: true, specialization: true }
                            }
                        }
                    }
                }
            }),
            prisma.admission.findMany({
                where: { patientId },
                take: limit,
                select: {
                    id: true,
                    ipMedications: {
                        take: limit,
                        orderBy: { createdAt: 'desc' },
                        select: {
                            id: true,
                            medicineName: true,
                            dosage: true,
                            frequency: true,
                            route: true,
                            duration: true,
                            startDate: true,
                            endDate: true,
                            notes: true,
                            createdAt: true,
                        }
                    },
                    doctor: {
                        select: { firstName: true, lastName: true }
                    }
                },
                orderBy: { admissionDate: 'desc' }
            }).catch(() => []),
            prisma.patientRegularMedication.findMany({
                where: { patientId },
                take: limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    medicationName: true,
                    dosage: true,
                    frequency: true,
                    reason: true,
                    startDate: true,
                    isActive: true,
                }
            }).catch(() => [])
        ]);

        const ipMedications = ipAdmissions.flatMap((adm: any) =>
            adm.ipMedications.map((m: any) => ({
                id: m.id,
                admissionNumber: `ADM-${adm.id.slice(0, 8).toUpperCase()}`,
                medicineName: m.medicineName,
                dosage: m.dosage,
                frequency: m.frequency,
                route: m.route,
                duration: m.duration,
                startDate: m.startDate,
                endDate: m.endDate,
                doctorName: adm.doctor ? `Dr. ${adm.doctor.firstName} ${adm.doctor.lastName || ''}`.trim() : null,
                notes: m.notes,
                createdAt: m.createdAt
            }))
        );

        return NextResponse.json({
            success: true,
            data: {
                opPrescriptions: opPrescriptions.map(p => ({
                    id: p.id,
                    opVisitId: p.opVisitId,
                    visitDate: p.opVisit?.visitDate,
                    tokenNumber: p.opVisit?.tokenNumber,
                    doctorName: p.opVisit?.doctor ? `Dr. ${p.opVisit.doctor.firstName} ${p.opVisit.doctor.lastName || ''}`.trim() : null,
                    specialization: p.opVisit?.doctor?.specialization || 'Consultant',
                    generalInstructions: p.generalInstructions,
                    status: p.status,
                    createdAt: p.createdAt,
                    items: p.items.map(i => ({
                        id: i.id,
                        medicineName: i.medicineName,
                        dosage: i.dosage,
                        frequency: i.frequency,
                        duration: i.duration,
                        instructions: i.instructions,
                        route: (i as any).route || 'Oral',
                        quantity: (i as any).quantity || 1
                    }))
                })),
                ipMedications,
                regularMedications: regularMedications.map(r => ({
                    id: r.id,
                    medicationName: r.medicationName,
                    dosage: r.dosage,
                    frequency: r.frequency,
                    reason: r.reason,
                    startDate: r.startDate,
                    isActive: r.isActive
                }))
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient prescriptions:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch prescriptions' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
