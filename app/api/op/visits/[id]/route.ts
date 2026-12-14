import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { OPVisitStatus } from 'prisma-client-custom';
import { ensureAppointmentsTable } from '@/lib/appointments-db';
import { serverCache } from '@/lib/services/server-cache.service';
import { generatePaymentRequestNumber } from '@/lib/utils/cashier';
import { invalidateOpVisitsCache, invalidateOpStatsCache } from '@/lib/services/op-visit-cache';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';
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
            where: { id: params.id },
            include: {
                patient: {
                    select: {
                        id: true,
                        patientId: true,
                        firstName: true,
                        lastName: true,
                    }
                },
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        consultationFee: true,
                    }
                },
                bills: {
                    include: { items: true },
                    orderBy: { createdAt: 'desc' }
                },
                paymentRequests: {
                    orderBy: { createdAt: 'desc' }
                }
            }
        });

        if (!currentVisit) {
            return NextResponse.json(
                { success: false, error: 'Visit not found' },
                { status: 404 }
            );
        }

        const authUser = (request as AuthenticatedRequest).user;
        const updateData: any = {};
        let doctorChangeInfo: {
            oldDoctorId: string;
            oldDoctorName: string;
            oldFee: number;
            newDoctorId: string;
            newDoctorName: string;
            newFee: number;
            netPaidConsultAmount: number;
            balance: number;
            oldTokenNumber: number;
            newTokenNumber: number;
            newDoctorRecord: any;
            visitDayStart: Date;
            visitDayEnd: Date;
        } | null = null;

        if (doctorId !== undefined) {
            updateData.doctorId = doctorId;
            if (doctorId && doctorId !== currentVisit.doctorId) {
                const newDoctor = await prisma.employee.findUnique({
                    where: { id: doctorId },
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                        qualification: true,
                        consultationFee: true,
                    }
                });
                if (!newDoctor) {
                    return NextResponse.json(
                        { success: false, error: 'Selected doctor not found' },
                        { status: 404 }
                    );
                }

                const hospitalTz = await getServerHospitalTimezone();
                const { start: visitDayStart, nextDay: visitDayEnd } = getHospitalDayRange(currentVisit.visitDate, hospitalTz);

                const lastTokenRow = await prisma.oPVisit.findFirst({
                    where: {
                        doctorId,
                        visitDate: { gte: visitDayStart, lt: visitDayEnd },
                    },
                    orderBy: { tokenNumber: 'desc' },
                    select: { tokenNumber: true },
                });
                const newTokenNumber = lastTokenRow ? lastTokenRow.tokenNumber + 1 : 1;
                updateData.tokenNumber = newTokenNumber;

                const oldFee = Number(currentVisit.doctor?.consultationFee || 0);
                const newFee = Number(newDoctor.consultationFee || 0);
                const oldDoctorName = currentVisit.doctor
                    ? `Dr. ${currentVisit.doctor.firstName} ${currentVisit.doctor.lastName || ''}`.trim()
                    : 'Previous Doctor';
                const newDoctorName = `Dr. ${newDoctor.firstName} ${newDoctor.lastName || ''}`.trim();

                // Compute net consultation amount already paid for this visit
                const allReqs = Array.isArray(currentVisit.paymentRequests) ? currentVisit.paymentRequests : [];
                const paidReqs = allReqs.filter((r: any) => (r.status || '').toUpperCase() === 'PAID');
                let netPaidConsultAmount = 0;
                if (paidReqs.length > 0) {
                    for (const pr of paidReqs) {
                        const rType = (pr.requestType || '').toUpperCase();
                        if (rType === 'CONSULTATION') {
                            netPaidConsultAmount += Math.max(0, Number(pr.amount || 0) - Number(pr.registrationFee || 0));
                        } else if (rType === 'DOCTOR_CHANGE_EXTRA') {
                            netPaidConsultAmount += Number(pr.amount || 0);
                        } else if (rType === 'DOCTOR_CHANGE_REFUND') {
                            netPaidConsultAmount -= Number(pr.amount || 0);
                        }
                    }
                } else {
                    const paidBills = (currentVisit.bills || []).filter((b: any) => (b.paymentStatus || '').toUpperCase() === 'PAID');
                    for (const b of paidBills) {
                        if (Array.isArray(b.items) && b.items.length > 0) {
                            for (const it of b.items) {
                                const desc = (it.description || '').toLowerCase();
                                if (desc.includes('consultation') || desc.includes('doctor change')) {
                                    netPaidConsultAmount += Number(it.amount || 0);
                                }
                            }
                        }
                    }
                    if (netPaidConsultAmount === 0 && (currentVisit.status !== 'REGISTERED' || currentVisit.currentStation !== 'BILLING')) {
                        netPaidConsultAmount = oldFee;
                    }
                }
                netPaidConsultAmount = Math.round(netPaidConsultAmount * 100) / 100;
                const balance = Math.round((newFee - netPaidConsultAmount) * 100) / 100;

                doctorChangeInfo = {
                    oldDoctorId: currentVisit.doctorId,
                    oldDoctorName,
                    oldFee,
                    newDoctorId: newDoctor.id,
                    newDoctorName,
                    newFee,
                    netPaidConsultAmount,
                    balance,
                    oldTokenNumber: currentVisit.tokenNumber,
                    newTokenNumber,
                    newDoctorRecord: newDoctor,
                    visitDayStart,
                    visitDayEnd,
                };
            }
        }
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

        let updatedVisit: any = null;
        for (let attempt = 0; attempt < 4; attempt++) {
            try {
                updatedVisit = await prisma.oPVisit.update({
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
                        },
                        paymentRequests: {
                            orderBy: { createdAt: 'desc' }
                        },
                        bills: {
                            include: { items: true },
                            orderBy: { createdAt: 'desc' }
                        }
                    }
                });
                break;
            } catch (updErr: any) {
                if (updErr?.code === 'P2002' && doctorChangeInfo && attempt < 3) {
                    const latestTokenRow = await prisma.oPVisit.findFirst({
                        where: {
                            doctorId: doctorChangeInfo.newDoctorId,
                            visitDate: { gte: doctorChangeInfo.visitDayStart, lt: doctorChangeInfo.visitDayEnd },
                        },
                        orderBy: { tokenNumber: 'desc' },
                        select: { tokenNumber: true },
                    });
                    const retryToken = latestTokenRow ? latestTokenRow.tokenNumber + 1 : updateData.tokenNumber + 1;
                    updateData.tokenNumber = retryToken;
                    doctorChangeInfo.newTokenNumber = retryToken;
                    continue;
                }
                throw updErr;
            }
        }

        // Handle financial adjustment & appointment sync when doctor changed
        let doctorChangeAdjustment: any = null;
        if (doctorChangeInfo) {
            // Keep linked appointment doctor & token in sync
            await prisma.$executeRawUnsafe(
                `UPDATE hospital_appointments SET doctorId = ?, tokenNumber = ?, updatedAt = NOW() WHERE opVisitId = ?`,
                doctorChangeInfo.newDoctorId,
                doctorChangeInfo.newTokenNumber,
                params.id
            ).catch(() => {});

            const allReqs = Array.isArray(currentVisit.paymentRequests) ? currentVisit.paymentRequests : [];
            const pendingInitialConsult = allReqs.find(
                (r: any) => (r.status || '').toUpperCase() === 'PENDING' && (r.requestType || '').toUpperCase() === 'CONSULTATION'
            );

            let createdOrUpdatedReq: any = null;
            if (pendingInitialConsult && doctorChangeInfo.netPaidConsultAmount === 0) {
                const regFee = Number(pendingInitialConsult.registrationFee || 0);
                const updatedAmt = doctorChangeInfo.newFee + regFee;
                createdOrUpdatedReq = await prisma.cashierPaymentRequest.update({
                    where: { id: pendingInitialConsult.id },
                    data: {
                        doctorName: doctorChangeInfo.newDoctorName,
                        amount: updatedAmt,
                        notes: regFee > 0
                            ? `Consultation Fee (₹${doctorChangeInfo.newFee}) + Registration Fee (₹${regFee})`
                            : `Consultation Fee (₹${doctorChangeInfo.newFee})`,
                    }
                });
            } else {
                // Cancel any prior pending doctor-change adjustment requests for this visit
                await prisma.cashierPaymentRequest.updateMany({
                    where: {
                        opVisitId: params.id,
                        requestType: { in: ['DOCTOR_CHANGE_EXTRA', 'DOCTOR_CHANGE_REFUND'] },
                        status: 'PENDING',
                    },
                    data: {
                        status: 'CANCELLED',
                        notes: 'Superseded by subsequent doctor change',
                    }
                });

                if (Math.abs(doctorChangeInfo.balance) > 0.01) {
                    const isExtra = doctorChangeInfo.balance > 0;
                    const absBal = Math.abs(doctorChangeInfo.balance);
                    const requestNumber = await generatePaymentRequestNumber(prisma);
                    const patName = currentVisit.patient
                        ? `${currentVisit.patient.firstName || ''} ${currentVisit.patient.lastName || ''}`.trim()
                        : 'Patient';

                    const adjMeta = {
                        kind: 'DOCTOR_CHANGE',
                        oldDoctorId: doctorChangeInfo.oldDoctorId,
                        oldDoctorName: doctorChangeInfo.oldDoctorName,
                        oldFee: doctorChangeInfo.oldFee,
                        newDoctorId: doctorChangeInfo.newDoctorId,
                        newDoctorName: doctorChangeInfo.newDoctorName,
                        newFee: doctorChangeInfo.newFee,
                        netPaidConsultAmount: doctorChangeInfo.netPaidConsultAmount,
                        balance: doctorChangeInfo.balance,
                        oldTokenNumber: doctorChangeInfo.oldTokenNumber,
                        newTokenNumber: doctorChangeInfo.newTokenNumber,
                    };

                    createdOrUpdatedReq = await prisma.cashierPaymentRequest.create({
                        data: {
                            requestNumber,
                            requestType: isExtra ? 'DOCTOR_CHANGE_EXTRA' : 'DOCTOR_CHANGE_REFUND',
                            patientId: currentVisit.patientId,
                            patientName: patName,
                            opVisitId: currentVisit.id,
                            doctorName: doctorChangeInfo.newDoctorName,
                            amount: absBal,
                            status: 'PENDING',
                            requestedBy: authUser?.username || 'SYSTEM',
                            opVisitData: JSON.stringify(adjMeta),
                            notes: isExtra
                                ? `Doctor Change Balance: ${doctorChangeInfo.oldDoctorName} (₹${doctorChangeInfo.oldFee}) → ${doctorChangeInfo.newDoctorName} (₹${doctorChangeInfo.newFee}) | Paid: ₹${doctorChangeInfo.netPaidConsultAmount} | Extra Payable: ₹${absBal}`
                                : `Doctor Change Refund: ${doctorChangeInfo.oldDoctorName} (₹${doctorChangeInfo.oldFee}) → ${doctorChangeInfo.newDoctorName} (₹${doctorChangeInfo.newFee}) | Paid: ₹${doctorChangeInfo.netPaidConsultAmount} | Refund Due: ₹${absBal}`,
                        }
                    });
                }
            }

            // Re-fetch paymentRequests so updatedVisit contains the latest list
            const latestReqs = await prisma.cashierPaymentRequest.findMany({
                where: { opVisitId: params.id },
                orderBy: { createdAt: 'desc' },
            });
            updatedVisit.paymentRequests = latestReqs;

            doctorChangeAdjustment = {
                oldDoctorId: doctorChangeInfo.oldDoctorId,
                oldDoctorName: doctorChangeInfo.oldDoctorName,
                oldFee: doctorChangeInfo.oldFee,
                newDoctorId: doctorChangeInfo.newDoctorId,
                newDoctorName: doctorChangeInfo.newDoctorName,
                newFee: doctorChangeInfo.newFee,
                netPaidConsultAmount: doctorChangeInfo.netPaidConsultAmount,
                balance: doctorChangeInfo.balance,
                oldTokenNumber: doctorChangeInfo.oldTokenNumber,
                newTokenNumber: doctorChangeInfo.newTokenNumber,
                paymentRequest: createdOrUpdatedReq ? {
                    id: createdOrUpdatedReq.id,
                    requestNumber: createdOrUpdatedReq.requestNumber,
                    requestType: createdOrUpdatedReq.requestType,
                    amount: Number(createdOrUpdatedReq.amount),
                    status: createdOrUpdatedReq.status,
                } : null,
            };
        }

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
        serverCache.invalidate(`op:visit:${params.id}`);
        invalidateOpVisitsCache();
        invalidateOpStatsCache();

        return NextResponse.json({
            success: true,
            data: {
                ...updatedVisit,
                respiratoryRate: respRate,
            },
            ...(doctorChangeAdjustment ? { doctorChangeAdjustment } : {}),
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
