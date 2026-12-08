import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { OPVisitStatus } from 'prisma-client-custom';
import { ensureAppointmentsTable } from '@/lib/appointments-db';
import { serverCache } from '@/lib/services/server-cache.service';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const cleanId = params?.id?.trim();
        if (!cleanId) {
            return NextResponse.json(
                { success: false, error: 'Visit ID is required' },
                { status: 400 }
            );
        }

        const forceFresh = request.nextUrl.searchParams.get('fresh') === 'true';

        const dataPayload = await serverCache.getOrSet(
            `op:visit:${cleanId}`,
            async () => {
                const [visitCore, diagnosticOrders, prescriptions, bills] = await Promise.all([
                    prisma.oPVisit.findUnique({
                        where: { id: cleanId },
                        include: {
                            patient: {
                                include: {
                                    medicalHistory: {
                                        orderBy: { createdAt: 'desc' }
                                    },
                                    regularMedications: {
                                        orderBy: { isActive: 'desc' }
                                    },
                                    allergies: true,
                                }
                            },
                            doctor: {
                                select: {
                                    id: true,
                                    employeeCode: true,
                                    firstName: true,
                                    lastName: true,
                                    specialization: true,
                                    qualification: true,
                                    consultationFee: true,
                                }
                            },
                            paymentRequests: {
                                orderBy: { createdAt: 'desc' }
                            },
                            billingItems: true,
                            eyeExam: true,
                            opticalRx: true
                        }
                    }),
                    prisma.diagnosticOrder.findMany({
                        where: { opVisitId: cleanId },
                        include: { items: true },
                        orderBy: { createdAt: 'desc' }
                    }),
                    prisma.oPPrescription.findMany({
                        where: { opVisitId: cleanId },
                        include: { items: true },
                        orderBy: { createdAt: 'desc' }
                    }),
                    prisma.bill.findMany({
                        where: { opVisitId: cleanId },
                        include: { items: true },
                        orderBy: { createdAt: 'desc' }
                    }),
                ]);

                if (!visitCore) return null;

                const visit = {
                    ...visitCore,
                    diagnosticOrders,
                    prescriptions,
                    bills,
                };

                let notesObj: any = {};
                if (visit.notes) {
                    try {
                        if (typeof visit.notes === 'string' && visit.notes.trim().startsWith('{')) {
                            notesObj = JSON.parse(visit.notes);
                        }
                    } catch {}
                }
                const respRate = notesObj.respiratoryRate || notesObj.vitals?.respiratoryRate || (visit as any).respiratoryRate || null;

                return {
                    ...visit,
                    respiratoryRate: respRate,
                };
            },
            { freshTtlMs: 20_000, staleTtlMs: 180_000, forceFresh }
        );

        if (!dataPayload) {
            console.warn(`[OP Visit API] Visit not found for ID: ${cleanId}`);
            return NextResponse.json(
                { success: false, error: 'Visit not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: dataPayload
        });
    } catch (error: any) {
        console.error('Error fetching OP visit:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to fetch OP visit details' },
            { status: 500 }
        );
    }
}

async function _hms_PATCH(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const body = await request.json();
        const {
            doctorId,
            visitType,
            notes,
            weight,
            height,
            bloodPressure,
            saturation,
            temperature,
            pulseRate,
            respiratoryRate,
            diagnosis,
            postDiagnosticSummary,
            chiefComplaint,
            status,
            currentStation,
            investigationDepts,
            medicalHistory,
            medications,
            allergies
        } = body;

        const currentVisit = await prisma.oPVisit.findUnique({
            where: { id: params.id }
        });

        if (!currentVisit) {
            return NextResponse.json(
                { success: false, error: 'Visit not found' },
                { status: 404 }
            );
        }

        const updateData: any = {};
        if (doctorId !== undefined) updateData.doctorId = doctorId;
        if (visitType !== undefined) updateData.visitType = visitType;

        // Ensure structured notes are merged cleanly from body
        let existingNotesObj: any = {};
        if (currentVisit.notes) {
            try {
                if (typeof currentVisit.notes === 'string' && currentVisit.notes.trim().startsWith('{')) {
                    existingNotesObj = JSON.parse(currentVisit.notes);
                }
            } catch {}
        }

        if (notes !== undefined) {
            let parsedNotes: any = {};
            if (typeof notes === 'string' && notes.trim().startsWith('{')) {
                try { parsedNotes = JSON.parse(notes); } catch {}
            } else if (typeof notes === 'object' && notes !== null) {
                parsedNotes = notes;
            }
            if (respiratoryRate !== undefined && !parsedNotes.respiratoryRate) {
                parsedNotes.respiratoryRate = respiratoryRate;
                if (!parsedNotes.vitals) parsedNotes.vitals = {};
                parsedNotes.vitals.respiratoryRate = respiratoryRate;
            }
            updateData.notes = JSON.stringify({ ...existingNotesObj, ...parsedNotes });
        } else if (
            respiratoryRate !== undefined ||
            body.comorbidities !== undefined ||
            body.conditionDurations !== undefined ||
            body.duration !== undefined ||
            body.regularMedications !== undefined ||
            body.pastSurgeries !== undefined ||
            body.familyHistory !== undefined ||
            body.familyConditionDurations !== undefined ||
            body.personalHistory !== undefined
        ) {
            const merged = {
                ...existingNotesObj,
                ...(respiratoryRate !== undefined ? { 
                    respiratoryRate,
                    vitals: { ...(existingNotesObj.vitals || {}), respiratoryRate }
                } : {}),
                ...(body.comorbidities !== undefined ? { comorbidities: body.comorbidities } : {}),
                ...(body.conditionDurations !== undefined ? { conditionDurations: body.conditionDurations } : {}),
                ...(body.duration !== undefined ? { duration: body.duration } : {}),
                ...(body.regularMedications !== undefined ? { regularMedications: body.regularMedications } : {}),
                ...(body.pastSurgeries !== undefined ? { pastSurgeries: body.pastSurgeries } : {}),
                ...(body.familyHistory !== undefined ? { familyHistory: body.familyHistory } : {}),
                ...(body.familyConditionDurations !== undefined ? { familyConditionDurations: body.familyConditionDurations } : {}),
                ...(body.personalHistory !== undefined ? { personalHistory: body.personalHistory } : {}),
            };
            updateData.notes = JSON.stringify(merged);
        }
        if (weight !== undefined) updateData.weight = weight ? String(weight) : null;
        if (height !== undefined) updateData.height = height ? String(height) : null;
        if (bloodPressure !== undefined) updateData.bloodPressure = bloodPressure;
        if (saturation !== undefined) updateData.saturation = saturation ? String(saturation) : null;
        if (temperature !== undefined) updateData.temperature = temperature ? String(temperature) : null;
        if (pulseRate !== undefined) updateData.pulseRate = pulseRate ? String(pulseRate) : null;
        if (diagnosis !== undefined) updateData.diagnosis = diagnosis;
        if (postDiagnosticSummary !== undefined) updateData.postDiagnosticSummary = postDiagnosticSummary;
        if (chiefComplaint !== undefined) updateData.chiefComplaint = chiefComplaint;
        if (status !== undefined) updateData.status = status as OPVisitStatus;
        if (currentStation !== undefined) updateData.currentStation = currentStation;
        if (investigationDepts !== undefined) updateData.investigationDepts = investigationDepts;

        const updatedVisit = await prisma.oPVisit.update({
            where: { id: params.id },
            data: updateData,
            include: {
                patient: {
                    include: {
                        medicalHistory: true,
                        regularMedications: true,
                        allergies: true
                    }
                },
                doctor: {
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                        qualification: true,
                        consultationFee: true,
                    }
                }
            }
        });

        // Sync medical history, medications, and allergies to patient if provided
        const effPatientId = currentVisit.patientId;
        if (effPatientId) {
            if (medicalHistory) {
                const existingHistory = await prisma.patientMedicalHistory.findFirst({
                    where: { patientId: effPatientId },
                });

                let histNotesObj: any = {};
                if (existingHistory?.notes) {
                    try {
                        if (typeof existingHistory.notes === 'string' && existingHistory.notes.trim().startsWith('{')) {
                            histNotesObj = JSON.parse(existingHistory.notes);
                        }
                    } catch {}
                }
                if (body.conditionDurations) histNotesObj.conditionDurations = body.conditionDurations;
                if (body.familyConditionDurations) histNotesObj.familyConditionDurations = body.familyConditionDurations;
                if (body.duration) histNotesObj.duration = body.duration;
                if (body.personalHistory) histNotesObj.personalHistory = body.personalHistory;
                const histNotesStr = Object.keys(histNotesObj).length > 0 ? JSON.stringify(histNotesObj) : undefined;

                if (existingHistory) {
                    await prisma.patientMedicalHistory.update({
                        where: { id: existingHistory.id },
                        data: {
                            preExistingDiseases: medicalHistory.preExistingDiseases || null,
                            chronicConditions: medicalHistory.chronicConditions || null,
                            pastSurgeries: medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: medicalHistory.familyMedicalHistory || null,
                            ...(histNotesStr ? { notes: histNotesStr } : {}),
                        },
                    });
                } else if (medicalHistory.preExistingDiseases || medicalHistory.pastSurgeries) {
                    await prisma.patientMedicalHistory.create({
                        data: {
                            patientId: effPatientId,
                            preExistingDiseases: medicalHistory.preExistingDiseases || null,
                            chronicConditions: medicalHistory.chronicConditions || null,
                            pastSurgeries: medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: medicalHistory.familyMedicalHistory || null,
                            notes: histNotesStr || null,
                        },
                    });
                }
            }

            if (Array.isArray(medications)) {
                const incomingMeds = medications;
                const existingMedIds = incomingMeds.filter((m: any) => m.id).map((m: any) => m.id);
                await prisma.patientRegularMedication.deleteMany({
                    where: {
                        patientId: effPatientId,
                        id: { notIn: existingMedIds },
                    },
                });
                for (const med of incomingMeds) {
                    const freqFormatted = `${med.frequency || ''}${med.duration ? ` (${med.duration})` : ''}`.trim() || null;
                    const reasonFormatted = `${med.instruction || med.reason || ''}${med.notes ? ` [${med.notes}]` : ''}`.trim() || null;
                    if (med.id) {
                        await prisma.patientRegularMedication.update({
                            where: { id: med.id },
                            data: {
                                medicationName: med.medicationName,
                                dosage: med.dosage || null,
                                frequency: freqFormatted || med.frequency || null,
                                reason: reasonFormatted || med.reason || null,
                                isActive: med.isActive ?? true,
                            },
                        });
                    } else if (med.medicationName && med.medicationName.trim()) {
                        await prisma.patientRegularMedication.create({
                            data: {
                                patientId: effPatientId,
                                medicationName: med.medicationName.trim(),
                                dosage: med.dosage || null,
                                frequency: freqFormatted || med.frequency || null,
                                reason: reasonFormatted || med.reason || null,
                                isActive: med.isActive ?? true,
                            },
                        });
                    }
                }
            }

            if (Array.isArray(allergies)) {
                const incomingAllergies = allergies;
                const existingAllergyIds = incomingAllergies.filter((a: any) => a.id).map((a: any) => a.id);
                await prisma.patientAllergy.deleteMany({
                    where: {
                        patientId: effPatientId,
                        id: { notIn: existingAllergyIds },
                    },
                });
                for (const allergy of incomingAllergies) {
                    const allergen = (allergy.allergenName || allergy.allergyName)?.trim();
                    if (!allergen) continue;
                    if (allergy.id) {
                        await prisma.patientAllergy.update({
                            where: { id: allergy.id },
                            data: {
                                allergyType: allergy.allergyType || 'Other',
                                allergenName: allergen,
                                severity: allergy.severity || null,
                                reaction: allergy.reaction || null,
                            },
                        });
                    } else {
                        await prisma.patientAllergy.create({
                            data: {
                                patientId: effPatientId,
                                allergyType: allergy.allergyType || 'Other',
                                allergenName: allergen,
                                severity: allergy.severity || null,
                                reaction: allergy.reaction || null,
                            },
                        });
                    }
                }
            }
        }

        let savedNotesObj: any = {};
        if (updatedVisit.notes) {
            try {
                if (typeof updatedVisit.notes === 'string' && updatedVisit.notes.trim().startsWith('{')) {
                    savedNotesObj = JSON.parse(updatedVisit.notes);
                }
            } catch {}
        }

        // Sync Review Date to Upcoming Appointments (hospital_appointments) & PatientFollowUp
        const hasReviewDateField = body.reviewDate !== undefined || Object.prototype.hasOwnProperty.call(savedNotesObj, 'reviewDate');
        if (hasReviewDateField) {
            const rawReview = body.reviewDate !== undefined ? body.reviewDate : savedNotesObj.reviewDate;
            const cleanReviewDate = typeof rawReview === 'string' ? rawReview.trim().slice(0, 10) : '';
            try {
                await ensureAppointmentsTable();
                const existingAppts: any[] = await prisma.$queryRawUnsafe(
                    `SELECT id FROM hospital_appointments WHERE opVisitId = ? AND tag = 'OP_REVIEW' LIMIT 1`,
                    params.id
                );

                if (cleanReviewDate && /^\d{4}-\d{2}-\d{2}$/.test(cleanReviewDate)) {
                    const pat = updatedVisit.patient;
                    const visitorName = pat ? `${pat.firstName || ''} ${pat.lastName || ''}`.trim() || 'Patient' : 'Patient';
                    const visitorMobile = pat?.phone || pat?.emergencyContactPhone || '0000000000';
                    const effDocId = updatedVisit.doctorId || currentVisit.doctorId;

                    if (existingAppts && existingAppts.length > 0) {
                        await prisma.$executeRawUnsafe(
                            `UPDATE hospital_appointments
                             SET appointmentDate = ?, doctorId = ?, status = 'scheduled', cancelReason = NULL, updatedAt = NOW()
                             WHERE id = ?`,
                            cleanReviewDate,
                            effDocId,
                            existingAppts[0].id
                        );
                    } else if (effDocId) {
                        await prisma.$executeRawUnsafe(
                            `INSERT INTO hospital_appointments (
                                id, patientId, doctorId, appointmentDate, appointmentTime, durationMinutes,
                                visitorName, visitorMobile, visitorAge, visitorGender,
                                bookingType, purpose, tag, notes, anySlot, status, opVisitId, createdBy, createdAt, updatedAt
                            ) VALUES (?, ?, ?, ?, '09:00', 15, ?, ?, ?, ?, 'Follow-up', 'Review / Follow-up', 'OP_REVIEW', ?, 1, 'scheduled', ?, 'doctor', NOW(), NOW())`,
                            crypto.randomUUID(),
                            effPatientId || null,
                            effDocId,
                            cleanReviewDate,
                            visitorName,
                            visitorMobile,
                            pat?.age ? String(pat.age) : null,
                            pat?.gender || 'Male',
                            `OP Case Sheet Review Date (Visit ID: ${params.id})`,
                            params.id
                        );
                    }

                    if (effPatientId) {
                        const existingFollowUp = await prisma.patientFollowUp.findFirst({
                            where: { opVisitId: params.id }
                        });
                        if (existingFollowUp) {
                            await prisma.patientFollowUp.update({
                                where: { id: existingFollowUp.id },
                                data: {
                                    scheduledDate: new Date(`${cleanReviewDate}T09:00:00`),
                                    status: 'PENDING',
                                    followUpReason: 'OP Review / Follow-up',
                                    createdById: effDocId || null,
                                }
                            });
                        } else {
                            await prisma.patientFollowUp.create({
                                data: {
                                    patientId: effPatientId,
                                    opVisitId: params.id,
                                    scheduledDate: new Date(`${cleanReviewDate}T09:00:00`),
                                    stationToVisit: 'DOCTOR',
                                    status: 'PENDING',
                                    followUpReason: 'OP Review / Follow-up',
                                    createdById: effDocId || null,
                                }
                            });
                        }
                    }
                } else if (existingAppts && existingAppts.length > 0) {
                    await prisma.$executeRawUnsafe(
                        `UPDATE hospital_appointments
                         SET status = 'cancelled', cancelReason = 'Review date cleared', updatedAt = NOW()
                         WHERE id = ? AND status = 'scheduled'`,
                        existingAppts[0].id
                    );
                }
            } catch (apptErr) {
                console.warn('Failed to sync OP reviewDate to appointments:', apptErr);
            }
        }

        const respRate = savedNotesObj.respiratoryRate || savedNotesObj.vitals?.respiratoryRate || null;
        serverCache.invalidatePrefix('op:');

        return NextResponse.json({
            success: true,
            data: {
                ...updatedVisit,
                respiratoryRate: respRate,
            },
        });
    } catch (error: any) {
        console.error('Error updating OP visit:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to update OP visit' },
            { status: 500 }
        );
    }
}

async function _hms_DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const visit = await prisma.oPVisit.findUnique({
            where: { id: params.id }
        });

        if (!visit) {
            return NextResponse.json(
                { success: false, error: 'Visit not found' },
                { status: 404 }
            );
        }

        await prisma.oPVisit.delete({
            where: { id: params.id }
        });

        return NextResponse.json({
            success: true,
            message: 'Visit deleted successfully'
        });
    } catch (error: any) {
        console.error('Error deleting OP visit:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to delete OP visit' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
