import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { ensureAppointmentsTable } from '@/lib/appointments-db';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import crypto from 'crypto';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const summary = await prisma.dischargeSummary.findFirst({
            where: { admissionId: params.id }
        });

        if (summary) {
            return NextResponse.json({
                diagnosis: summary.finalDiagnosis,
                treatmentGiven: summary.treatmentSummary,
                dischargeAdvice: summary.followUpInstructions || '',
                conditionAtDischarge: summary.dischargeCondition,
                // New Fields
                admittingDiagnosis: summary.admittingDiagnosis || '',
                presentingComplaints: summary.presentingComplaints || '',
                pastMedicalHistory: summary.pastMedicalHistory || '',
                surgicalHistory: summary.surgicalHistory || '',
                drugAllergies: summary.drugAllergies || '',
                familyHistory: summary.familyHistory || '',
                socialHistory: summary.socialHistory || '',
                systemicExamination: summary.systemicExamination || '',
                hospitalCourse: summary.hospitalCourse || '',
                followUpDate: summary.dischargeDate ? summary.dischargeDate.toISOString() : null,
                // Array/Special tables fields
                admissionSpO2: summary.admissionSpO2 || '',
                admissionGCS: summary.admissionGCS || '',
                dischargeSpO2: summary.dischargeSpO2 || '',
                laboratoryResults: summary.laboratoryResults || [],
                imagingMicrobiology: summary.imagingMicrobiology || '',
                dischargeMedications: summary.dischargeMedications || [],
                followUpAppointments: summary.followUpAppointments || []
            });
        }

        return NextResponse.json(null);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch discharge summary' }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const {
            diagnosis, treatmentGiven, dischargeAdvice, followUpDate, conditionAtDischarge,
            admittingDiagnosis, presentingComplaints, pastMedicalHistory, surgicalHistory,
            drugAllergies, familyHistory, socialHistory, systemicExamination, hospitalCourse,
            admissionSpO2, admissionGCS, dischargeSpO2, laboratoryResults, imagingMicrobiology,
            dischargeMedications, followUpAppointments
        } = body;

        const dataPayload = {
            finalDiagnosis: diagnosis || '',
            treatmentSummary: treatmentGiven || '',
            followUpInstructions: dischargeAdvice || '',
            dischargeCondition: conditionAtDischarge || 'STABLE',
            dischargeDate: followUpDate ? new Date(followUpDate) : new Date(),

            admittingDiagnosis, presentingComplaints, pastMedicalHistory, surgicalHistory,
            drugAllergies, familyHistory, socialHistory, systemicExamination, hospitalCourse,

            admissionSpO2, admissionGCS, dischargeSpO2,
            laboratoryResults: laboratoryResults || [],
            imagingMicrobiology,
            dischargeMedications: dischargeMedications || [],
            followUpAppointments: followUpAppointments || []
        };

        const summary = await prisma.dischargeSummary.findFirst({
            where: { admissionId: params.id }
        });

        ipServerCache.invalidateAllAdmissionData(params.id);

        let savedRecord;
        if (summary) {
            savedRecord = await prisma.dischargeSummary.update({
                where: { id: summary.id },
                data: dataPayload
            });
        } else {
            savedRecord = await prisma.dischargeSummary.create({
                data: {
                    ...dataPayload,
                    admissionId: params.id,
                }
            });
        }

        // Sync Follow-Up Appointments from IP Discharge Summary into hospital_appointments
        try {
            const validFollowUps = (Array.isArray(followUpAppointments) ? followUpAppointments : []).filter(
                (a: any) => a && typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date.trim())
            );
            const admission = await prisma.admission.findUnique({
                where: { id: params.id },
                include: { patient: true, doctor: true }
            });
            if (admission?.patient) {
                let targetDoctorId = admission.doctorId || null;
                if (!targetDoctorId) {
                    const fallbackDoc = await prisma.employee.findFirst({
                        where: { employeeType: 'DOCTOR' },
                        select: { id: true }
                    });
                    targetDoctorId = fallbackDoc?.id || null;
                }
                if (targetDoctorId) {
                    await ensureAppointmentsTable();
                    const session = await getSession();
                    const refKey = `IP_ADMISSION:${params.id}`;

                    // Remove previous un-checked-in IP follow-up appointments for this admission so edits stay in sync
                    await prisma.$executeRawUnsafe(
                        `DELETE FROM hospital_appointments WHERE referenceDetails = ? AND tag = 'IP_FOLLOW_UP' AND status = 'scheduled'`,
                        refKey
                    );

                    const existingCheckedRows: any[] = await prisma.$queryRawUnsafe(
                        `SELECT DATE_FORMAT(appointmentDate, '%Y-%m-%d') AS dateStr FROM hospital_appointments WHERE referenceDetails = ? AND tag = 'IP_FOLLOW_UP' AND status != 'scheduled'`,
                        refKey
                    );
                    const existingDates = new Set((existingCheckedRows || []).map((r: any) => r.dateStr));

                    const patientName = `${admission.patient.firstName || ''} ${admission.patient.lastName || ''}`.trim() || 'IP Patient';
                    const patientMobile = admission.patient.phone || '0000000000';
                    const patientAge = admission.patient.age ? String(admission.patient.age) : null;
                    const patientGender = admission.patient.gender || 'Male';
                    const createdBy = session?.fullName || session?.username || 'IP Discharge';

                    for (const item of validFollowUps) {
                        const dateStr = item.date.trim();
                        if (existingDates.has(dateStr)) continue;
                        existingDates.add(dateStr);

                        const dept = item.department ? String(item.department).trim() : '';
                        const purpose = item.purpose ? String(item.purpose).trim().slice(0, 100) : 'Follow-up';
                        const notesText = dept
                            ? `IP Discharge Follow-Up · Dept: ${dept}`
                            : 'IP Discharge Follow-Up';

                        await prisma.$executeRawUnsafe(
                            `INSERT INTO hospital_appointments (
                                id, patientId, doctorId, appointmentDate, appointmentTime, durationMinutes,
                                visitorName, visitorMobile, visitorAge, visitorGender,
                                bookingType, purpose, source, referenceDetails, tag, notes,
                                isRecurring, anySlot, status, createdBy, createdAt, updatedAt
                            ) VALUES (?, ?, ?, ?, '10:00', 30, ?, ?, ?, ?, 'IP Follow-Up', ?, 'IP Follow-Up', ?, 'IP_FOLLOW_UP', ?, 0, 1, 'scheduled', ?, NOW(), NOW())`,
                            crypto.randomUUID(),
                            admission.patientId,
                            targetDoctorId,
                            dateStr,
                            patientName,
                            patientMobile,
                            patientAge,
                            patientGender,
                            purpose,
                            refKey,
                            notesText,
                            createdBy
                        );
                    }
                }
            }
        } catch (syncErr) {
            console.warn('Follow-up appointment sync warning:', syncErr);
        }

        return NextResponse.json(savedRecord);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Failed to save discharge summary' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
