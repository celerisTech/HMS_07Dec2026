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
            include: {
                allergies: {
                    select: {
                        id: true,
                        allergenName: true,
                        allergyType: true,
                        severity: true,
                        reaction: true
                    }
                },
                medicalHistory: {
                    select: {
                        id: true,
                        chronicConditions: true,
                        preExistingDiseases: true,
                        pastSurgeries: true,
                        familyMedicalHistory: true,
                        notes: true
                    }
                },
                regularMedications: {
                    where: { isActive: true },
                    select: {
                        id: true,
                        medicationName: true,
                        dosage: true,
                        frequency: true,
                        reason: true
                    }
                },
                opVisits: {
                    orderBy: { visitDate: 'desc' },
                    take: 3,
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
                        prescriptions: {
                            include: {
                                items: true
                            },
                            orderBy: { createdAt: 'desc' }
                        },
                        diagnosticOrders: {
                            include: {
                                items: true
                            },
                            orderBy: { createdAt: 'desc' }
                        }
                    }
                },
                diagnosticOrders: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    include: {
                        items: true,
                        doctor: {
                            select: {
                                firstName: true,
                                lastName: true
                            }
                        }
                    }
                }
            }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const { searchParams } = new URL(request.url);
        const requestedOpVisitId = searchParams.get('opVisitId');

        const latestVisit = (requestedOpVisitId
            ? patient.opVisits.find(v => v.id === requestedOpVisitId)
            : null) || patient.opVisits[0] || null;

        // Collect all OP prescriptions from the latest visit (or across recent visits)
        let opPrescriptionItems: any[] = [];
        if (latestVisit && latestVisit.prescriptions?.length > 0) {
            opPrescriptionItems = latestVisit.prescriptions.flatMap(p => 
                p.items.map(item => ({
                    id: item.id,
                    medicineName: item.medicineName,
                    dosage: item.dosage,
                    frequency: item.frequency,
                    duration: item.duration,
                    route: item.route,
                    beforeAfterFood: item.beforeAfterFood,
                    instructions: item.instructions,
                    prescribedAt: p.createdAt
                }))
            );
        } else if (patient.opVisits.length > 0) {
            // Fallback to recent visits if latest had no prescriptions
            for (const v of patient.opVisits) {
                if (v.prescriptions?.length > 0) {
                    opPrescriptionItems = v.prescriptions.flatMap(p => 
                        p.items.map(item => ({
                            id: item.id,
                            medicineName: item.medicineName,
                            dosage: item.dosage,
                            frequency: item.frequency,
                            duration: item.duration,
                            route: item.route,
                            beforeAfterFood: item.beforeAfterFood,
                            instructions: item.instructions,
                            prescribedAt: p.createdAt
                        }))
                    );
                    break;
                }
            }
        }

        // Collect lab tests / diagnostic orders from latest visit and patient level
        let labTestItems: any[] = [];
        const seenOrderIds = new Set<string>();

        if (latestVisit?.diagnosticOrders?.length > 0) {
            latestVisit.diagnosticOrders.forEach(o => {
                seenOrderIds.add(o.id);
                o.items.forEach(item => {
                    labTestItems.push({
                        id: item.id,
                        orderId: o.id,
                        orderStatus: o.status,
                        testName: [item.scanType, item.bodyPart].filter(Boolean).join(' - ') || 'Diagnostic Investigation',
                        scanType: item.scanType,
                        bodyPart: item.bodyPart,
                        status: item.status,
                        result: item.result,
                        attachmentUrl: item.attachmentUrl,
                        orderedAt: o.createdAt
                    });
                });
            });
        }

        // Add any recent patient-level diagnostic orders
        if (patient.diagnosticOrders?.length > 0) {
            patient.diagnosticOrders.forEach(o => {
                if (!seenOrderIds.has(o.id)) {
                    seenOrderIds.add(o.id);
                    o.items.forEach(item => {
                        labTestItems.push({
                            id: item.id,
                            orderId: o.id,
                            orderStatus: o.status,
                            testName: [item.scanType, item.bodyPart].filter(Boolean).join(' - ') || 'Diagnostic Investigation',
                            scanType: item.scanType,
                            bodyPart: item.bodyPart,
                            status: item.status,
                            result: item.result,
                            attachmentUrl: item.attachmentUrl,
                            orderedAt: o.createdAt
                        });
                    });
                }
            });
        }

        // Format chronic conditions list
        const chronicConditions: string[] = [];
        patient.medicalHistory.forEach(m => {
            if (m.chronicConditions) {
                m.chronicConditions.split(',').map(c => c.trim()).filter(Boolean).forEach(c => {
                    if (!chronicConditions.includes(c)) chronicConditions.push(c);
                });
            }
            if (m.preExistingDiseases) {
                m.preExistingDiseases.split(',').map(c => c.trim()).filter(Boolean).forEach(c => {
                    if (!chronicConditions.includes(c)) chronicConditions.push(c);
                });
            }
        });

        const pastSurgeries: string[] = [];
        patient.medicalHistory.forEach(m => {
            if (m.pastSurgeries) {
                m.pastSurgeries.split(',').map(s => s.trim()).filter(Boolean).forEach(s => {
                    if (!pastSurgeries.includes(s)) pastSurgeries.push(s);
                });
            }
        });

        return NextResponse.json({
            success: true,
            data: {
                patient: {
                    id: patient.id,
                    patientId: patient.patientId,
                    name: `${patient.firstName} ${patient.lastName}`.trim(),
                    age: patient.age,
                    gender: patient.gender,
                    bloodGroup: patient.bloodGroup,
                    phone: patient.phone
                },
                latestOpVisit: latestVisit ? {
                    id: latestVisit.id,
                    tokenNumber: latestVisit.tokenNumber,
                    visitDate: latestVisit.visitDate,
                    status: latestVisit.status,
                    currentStation: latestVisit.currentStation,
                    chiefComplaint: latestVisit.chiefComplaint,
                    diagnosis: latestVisit.diagnosis,
                    notes: latestVisit.notes,
                    vitals: (() => {
                        let notesObj: any = {};
                        if (latestVisit.notes) {
                            try {
                                if (typeof latestVisit.notes === 'string' && latestVisit.notes.trim().startsWith('{')) {
                                    notesObj = JSON.parse(latestVisit.notes);
                                } else if (typeof latestVisit.notes === 'object') {
                                    notesObj = latestVisit.notes;
                                }
                            } catch {}
                        }
                        const respRate = notesObj.respiratoryRate || notesObj.vitals?.respiratoryRate || notesObj.vitals?.customVitals?.respiratoryRate || '';
                        return {
                            bloodPressure: latestVisit.bloodPressure || '',
                            temperature: latestVisit.temperature || '',
                            pulseRate: latestVisit.pulseRate || '',
                            saturation: latestVisit.saturation || '',
                            respiratoryRate: respRate,
                            weight: latestVisit.weight || '',
                            height: latestVisit.height || ''
                        };
                    })(),
                    doctor: latestVisit.doctor ? {
                        id: latestVisit.doctor.id,
                        name: `Dr. ${latestVisit.doctor.firstName} ${latestVisit.doctor.lastName || ''}`.trim(),
                        specialization: latestVisit.doctor.specialization || 'Consultant'
                    } : null
                } : null,
                opPrescriptions: opPrescriptionItems,
                labTests: labTestItems,
                allergies: patient.allergies,
                medicalHistory: {
                    chronicConditions,
                    pastSurgeries,
                    records: patient.medicalHistory,
                    raw: patient.medicalHistory[0] || null
                },
                regularMedications: (patient.regularMedications || []).filter(
                    (m: any) => !m.reason || !m.reason.includes('From OP Visit Prescription')
                ),
                totalVisits: patient.opVisits.length
            }
        });
    } catch (error: any) {
        console.error('Error fetching OP transfer data:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch OP clinical transfer data' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
