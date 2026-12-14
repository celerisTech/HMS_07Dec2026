import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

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
            select: { id: true, weight: true, height: true }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const searchParams = request.nextUrl.searchParams;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50), 100);
        const skip = (page - 1) * limit;

        const [visits, observations] = await Promise.all([
            prisma.oPVisit.findMany({
                where: {
                    patientId: patient.id,
                    OR: [
                        { bloodPressure: { not: null } },
                        { pulseRate: { not: null } },
                        { temperature: { not: null } },
                        { saturation: { not: null } },
                        { weight: { not: null } },
                        { height: { not: null } }
                    ]
                },
                orderBy: { visitDate: 'desc' },
                skip,
                take: limit,
                select: {
                    id: true,
                    visitDate: true,
                    tokenNumber: true,
                    bloodPressure: true,
                    pulseRate: true,
                    temperature: true,
                    saturation: true,
                    weight: true,
                    height: true,
                    doctor: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            specialization: true
                        }
                    }
                }
            }),
            prisma.dailyObservation.findMany({
                where: {
                    admission: {
                        patientId: patient.id
                    }
                },
                orderBy: { observationDate: 'desc' },
                skip,
                take: limit,
                select: {
                    id: true,
                    admissionId: true,
                    observationDate: true,
                    bloodPressure: true,
                    pulse: true,
                    temperature: true,
                    spO2: true,
                    respiratoryRate: true,
                    notes: true,
                    admission: {
                        select: {
                            id: true,
                            roomNumber: true,
                            bedNumber: true,
                            status: true,
                            doctor: {
                                select: {
                                    id: true,
                                    firstName: true,
                                    lastName: true,
                                    specialization: true
                                }
                            }
                        }
                    }
                }
            })
        ]);

        const opVitals = visits.map(v => {
            const w = v.weight ? parseFloat(v.weight) : (patient.weight ? Number(patient.weight) : null);
            const h = v.height ? parseFloat(v.height) : (patient.height ? Number(patient.height) : null);
            let bmi = null;
            if (w && h && h > 0) {
                const heightM = h / 100;
                bmi = parseFloat((w / (heightM * heightM)).toFixed(1));
            }

            return {
                id: v.id,
                source: 'OP' as const,
                encounterType: 'Outpatient Visit',
                encounterLabel: `OP Token #${v.tokenNumber || '—'}`,
                visitId: v.id,
                admissionId: null,
                tokenNumber: v.tokenNumber,
                roomNumber: null,
                bedNumber: null,
                recordedAt: v.visitDate,
                bloodPressure: v.bloodPressure || null,
                pulseRate: v.pulseRate || null,
                temperature: v.temperature || null,
                saturation: v.saturation || null,
                respiratoryRate: null,
                weight: v.weight || patient.weight || null,
                height: v.height || patient.height || null,
                bmi,
                notes: null,
                doctor: v.doctor ? `Dr. ${v.doctor.firstName} ${v.doctor.lastName || ''}`.trim() : 'OP Attending Clinician'
            };
        });

        const ipVitals = observations.map(obs => {
            const w = patient.weight ? Number(patient.weight) : null;
            const h = patient.height ? Number(patient.height) : null;
            let bmi = null;
            if (w && h && h > 0) {
                const heightM = h / 100;
                bmi = parseFloat((w / (heightM * heightM)).toFixed(1));
            }

            return {
                id: obs.id,
                source: 'IP' as const,
                encounterType: 'Inpatient Observation',
                encounterLabel: `IP Ward · Bed ${obs.admission?.bedNumber || '—'}`,
                visitId: null,
                admissionId: obs.admissionId,
                tokenNumber: null,
                roomNumber: obs.admission?.roomNumber || null,
                bedNumber: obs.admission?.bedNumber || null,
                recordedAt: obs.observationDate,
                bloodPressure: obs.bloodPressure || null,
                pulseRate: obs.pulse || null,
                temperature: obs.temperature || null,
                saturation: obs.spO2 || null,
                respiratoryRate: obs.respiratoryRate || null,
                weight: patient.weight || null,
                height: patient.height || null,
                bmi,
                notes: obs.notes || null,
                doctor: obs.admission?.doctor
                    ? `Dr. ${obs.admission.doctor.firstName} ${obs.admission.doctor.lastName || ''}`.trim()
                    : 'Ward Nursing Staff'
            };
        });

        // Merge and sort chronologically descending
        const unifiedVitals = [...opVitals, ...ipVitals].sort((a, b) => {
            return new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime();
        });

        return NextResponse.json({
            success: true,
            data: unifiedVitals,
            counts: {
                total: unifiedVitals.length,
                op: opVitals.length,
                ip: ipVitals.length
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient vitals:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch vitals' },
            { status: 500 }
        );
    }
}

async function _hms_POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const idOrPatientId = params.id;
        const body = await request.json();
        const {
            bloodPressure,
            pulseRate,
            temperature,
            saturation,
            respiratoryRate,
            notes,
            weight,
            height,
            visitId,
            admissionId,
            source
        } = body;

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

        // Update Patient's weight & height if provided
        const patientUpdates: any = {};
        if (weight !== undefined) patientUpdates.weight = weight ? String(weight) : null;
        if (height !== undefined) patientUpdates.height = height ? String(height) : null;

        if (Object.keys(patientUpdates).length > 0) {
            await prisma.patient.update({
                where: { id: patient.id },
                data: patientUpdates
            });
        }

        // 1. If explicit admissionId or source === 'IP', record as DailyObservation
        let recordedObservationId = null;
        if (admissionId || source === 'IP') {
            const targetAdmission = admissionId
                ? await prisma.admission.findUnique({ where: { id: admissionId } })
                : await prisma.admission.findFirst({
                    where: { patientId: patient.id, status: 'admitted' },
                    orderBy: { admissionDate: 'desc' }
                });

            if (targetAdmission) {
                const obs = await prisma.dailyObservation.create({
                    data: {
                        admissionId: targetAdmission.id,
                        observationDate: new Date(),
                        bloodPressure: bloodPressure ? String(bloodPressure).trim() : null,
                        pulse: pulseRate ? String(pulseRate).trim() : null,
                        temperature: temperature ? String(temperature).trim() : null,
                        spO2: saturation ? String(saturation).trim() : null,
                        respiratoryRate: respiratoryRate ? String(respiratoryRate).trim() : null,
                        notes: notes ? String(notes).trim() : null
                    }
                });
                recordedObservationId = obs.id;
            }
        }

        // 2. Otherwise update OPVisit if targetVisit exists
        let targetVisitId = visitId;
        if (!recordedObservationId) {
            if (!targetVisitId) {
                const hospitalTz = await getServerHospitalTimezone();
                const startOfDay = getHospitalDayRange(new Date(), hospitalTz).start;

                const todayVisit = await prisma.oPVisit.findFirst({
                    where: {
                        patientId: patient.id,
                        visitDate: { gte: startOfDay }
                    },
                    orderBy: { visitDate: 'desc' }
                });

                if (todayVisit) {
                    targetVisitId = todayVisit.id;
                } else {
                    // Find most recent visit
                    const recentVisit = await prisma.oPVisit.findFirst({
                        where: { patientId: patient.id },
                        orderBy: { visitDate: 'desc' }
                    });
                    if (recentVisit) {
                        targetVisitId = recentVisit.id;
                    }
                }
            }

            if (targetVisitId) {
                const visitUpdates: any = {};
                if (bloodPressure !== undefined) visitUpdates.bloodPressure = bloodPressure ? String(bloodPressure).trim() : null;
                if (pulseRate !== undefined) visitUpdates.pulseRate = pulseRate ? String(pulseRate).trim() : null;
                if (temperature !== undefined) visitUpdates.temperature = temperature ? String(temperature).trim() : null;
                if (saturation !== undefined) visitUpdates.saturation = saturation ? String(saturation).trim() : null;
                if (weight !== undefined) visitUpdates.weight = weight ? String(weight).trim() : null;
                if (height !== undefined) visitUpdates.height = height ? String(height).trim() : null;

                await prisma.oPVisit.update({
                    where: { id: targetVisitId },
                    data: visitUpdates
                });
            }
        }

        return NextResponse.json({
            success: true,
            message: 'Vitals successfully recorded',
            data: {
                patientId: patient.id,
                visitId: targetVisitId,
                bloodPressure,
                pulseRate,
                temperature,
                saturation,
                weight,
                height
            }
        });
    } catch (error: any) {
        console.error('Error saving patient vitals:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to save vitals' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
