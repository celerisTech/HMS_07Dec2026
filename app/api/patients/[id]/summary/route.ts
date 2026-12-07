import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { normalizeStation } from '@/lib/constants/stations';
import { getVisitStatusMeta } from '@/lib/constants/status';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const idOrPatientId = params.id;

        // 1. Fetch patient basic demographics
        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: idOrPatientId },
                    { patientId: idOrPatientId }
                ]
            },
            select: {
                id: true,
                patientId: true,
                title: true,
                firstName: true,
                lastName: true,
                dateOfBirth: true,
                age: true,
                gender: true,
                bloodGroup: true,
                phone: true,
                alternatePhone: true,
                email: true,
                address: true,
                city: true,
                state: true,
                pincode: true,
                height: true,
                weight: true,
                emergencyContactName: true,
                emergencyContactPhone: true,
                patientType: true,
                referredBy: true,
                createdAt: true,
                updatedAt: true
            }
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const patientId = patient.id;
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        // 2. Fetch Alerts (allergies, medical history, regular medications) concurrently
        const [allergies, medicalHistoryList, regularMeds] = await Promise.all([
            prisma.patientAllergy.findMany({
                where: { patientId },
                select: {
                    id: true,
                    allergyType: true,
                    allergenName: true,
                    severity: true,
                    reaction: true,
                    createdAt: true
                }
            }).catch(() => []),

            prisma.patientMedicalHistory.findMany({
                where: { patientId },
                select: {
                    id: true,
                    chronicConditions: true,
                    preExistingDiseases: true,
                    pastSurgeries: true,
                    familyMedicalHistory: true,
                    notes: true
                }
            }).catch(() => []),

            prisma.patientRegularMedication.findMany({
                where: { patientId, isActive: true },
                select: {
                    id: true,
                    medicationName: true,
                    dosage: true,
                    frequency: true,
                    reason: true,
                    startDate: true,
                    isActive: true
                }
            }).catch(() => [])
        ]);

        // Parse conditions from medical history
        const conditions: string[] = [];
        medicalHistoryList.forEach((m) => {
            if (m.chronicConditions) {
                m.chronicConditions.split(',').map(c => c.trim()).filter(Boolean).forEach(c => {
                    if (!conditions.includes(c)) conditions.push(c);
                });
            }
            if (m.preExistingDiseases) {
                m.preExistingDiseases.split(',').map(c => c.trim()).filter(Boolean).forEach(c => {
                    if (!conditions.includes(c)) conditions.push(c);
                });
            }
        });

        // 3. Fetch Today's Visit (or latest visit within last 24h if active)
        const latestVisits = await prisma.oPVisit.findMany({
            where: { patientId },
            orderBy: { visitDate: 'desc' },
            take: 2,
            select: {
                id: true,
                visitDate: true,
                status: true,
                currentStation: true,
                tokenNumber: true,
                chiefComplaint: true,
                diagnosis: true,
                bloodPressure: true,
                pulseRate: true,
                temperature: true,
                saturation: true,
                weight: true,
                height: true,
                doctorId: true,
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        specialization: true
                    }
                }
            }
        }).catch(() => []);

        const latestVisit = latestVisits[0] || null;
        let todayVisitPayload = null;

        if (latestVisit) {
            const vDate = new Date(latestVisit.visitDate);
            const now = new Date();

            // Check if latest visit is strictly today (same calendar date in local or IST)
            const isLocalToday = (
                vDate.getFullYear() === now.getFullYear() &&
                vDate.getMonth() === now.getMonth() &&
                vDate.getDate() === now.getDate()
            );
            const istOffset = 5.5 * 60 * 60 * 1000;
            const vDateIST = new Date(vDate.getTime() + istOffset);
            const nowIST = new Date(now.getTime() + istOffset);
            const isISTToday = (
                vDateIST.getUTCFullYear() === nowIST.getUTCFullYear() &&
                vDateIST.getUTCMonth() === nowIST.getUTCMonth() &&
                vDateIST.getUTCDate() === nowIST.getUTCDate()
            );

            const isToday = isLocalToday || isISTToday;

            // ONLY populate today's encounter if there is an actual visit scheduled/registered TODAY
            if (isToday) {
                const stationMeta = normalizeStation(latestVisit.currentStation);
                const statusMeta = getVisitStatusMeta(latestVisit.status, latestVisit.currentStation);
                const docName = latestVisit.doctor
                    ? `Dr. ${latestVisit.doctor.firstName} ${latestVisit.doctor.lastName || ''}`.trim()
                    : null;

                todayVisitPayload = {
                    visitId: latestVisit.id,
                    visitNumber: `OP-${latestVisit.tokenNumber || latestVisit.id.slice(0, 6).toUpperCase()}`,
                    visitDate: latestVisit.visitDate,
                    status: latestVisit.status,
                    currentStation: latestVisit.currentStation || 'REGISTRATION',
                    stationMeta,
                    statusMeta,
                    tokenNumber: latestVisit.tokenNumber,
                    chiefComplaint: latestVisit.chiefComplaint,
                    diagnosis: latestVisit.diagnosis,
                    doctorId: latestVisit.doctorId,
                    doctor: docName ? {
                        id: latestVisit.doctorId,
                        name: docName,
                        specialization: latestVisit.doctor?.specialization || 'Consultant'
                    } : null
                };
            }
        }

        // 4. Fetch Active IP Admission (if admitted)
        const activeAdmission = await prisma.admission.findFirst({
            where: {
                patientId,
                status: 'admitted',
                dischargeDate: null
            },
            select: {
                id: true,
                admissionDate: true,
                status: true,
                roomNumber: true,
                bedNumber: true,
                diagnosis: true,
                chiefComplaint: true,
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        specialization: true
                    }
                }
            }
        }).catch(() => null);

        let activeAdmissionPayload = null;
        if (activeAdmission) {
            const docName = activeAdmission.doctor
                ? `Dr. ${activeAdmission.doctor.firstName} ${activeAdmission.doctor.lastName || ''}`.trim()
                : null;

            activeAdmissionPayload = {
                admissionId: activeAdmission.id,
                admissionNumber: `ADM-${activeAdmission.id.slice(0, 6).toUpperCase()}`,
                admissionDate: activeAdmission.admissionDate,
                ward: 'Inpatient Ward',
                room: activeAdmission.roomNumber ? `Room ${activeAdmission.roomNumber}` : null,
                bed: activeAdmission.bedNumber ? `Bed ${activeAdmission.bedNumber}` : null,
                doctor: docName ? {
                    id: activeAdmission.doctor?.id,
                    name: docName,
                    specialization: activeAdmission.doctor?.specialization || 'Attending'
                } : null
            };
        }

        // 5. Pending financials & tests
        const [pendingBills, pendingCashierRequests, pendingTestsCount, upcomingFollowUp, upcomingAppointment] = await Promise.all([
            prisma.bill.findMany({
                where: {
                    patientId,
                    paymentStatus: { in: ['PENDING', 'PARTIAL', 'pending', 'partial'] }
                },
                select: {
                    id: true,
                    totalAmount: true,
                    advancePaid: true,
                    balanceAmount: true
                }
            }).catch(() => []),

            prisma.cashierPaymentRequest.findMany({
                where: {
                    OR: [
                        { patientId: patient.id },
                        { patientId: patient.patientId }
                    ],
                    status: 'PENDING'
                },
                select: {
                    id: true,
                    amount: true
                }
            }).catch(() => []),

            prisma.diagnosticOrder.count({
                where: {
                    patientId,
                    status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS', 'PENDING'] }
                }
            }).catch(() => 0),

            prisma.patientFollowUp.findFirst({
                where: {
                    patientId,
                    status: { in: ['PENDING', 'RESCHEDULED'] }
                },
                orderBy: { scheduledDate: 'asc' },
                select: {
                    id: true,
                    scheduledDate: true,
                    notes: true,
                    createdBy: {
                        select: { firstName: true, lastName: true }
                    }
                }
            }).catch(() => null),

            prisma.appointment.findFirst({
                where: {
                    patientId,
                    appointmentDate: { gte: startOfToday },
                    status: { in: ['SCHEDULED', 'CONFIRMED', 'scheduled', 'confirmed'] }
                },
                orderBy: { appointmentDate: 'asc' },
                select: {
                    id: true,
                    appointmentDate: true,
                    appointmentTime: true,
                    type: true,
                    status: true,
                    doctor: {
                        select: { firstName: true, lastName: true, specialization: true }
                    }
                }
            }).catch(() => null)
        ]);

        // Calculate total outstanding amount
        let billOutstanding = 0;
        pendingBills.forEach(b => {
            const tot = Number(b.totalAmount || 0);
            const adv = Number(b.advancePaid || 0);
            const bal = Number(b.balanceAmount ?? Math.max(0, tot - adv));
            if (bal > 0) billOutstanding += bal;
        });

        let cashierOutstanding = 0;
        pendingCashierRequests.forEach(r => {
            const tot = Number(r.amount || 0);
            if (tot > 0) cashierOutstanding += tot;
        });

        const totalOutstanding = Math.max(billOutstanding, cashierOutstanding, billOutstanding + cashierOutstanding > 0 ? Math.max(billOutstanding, cashierOutstanding) : 0);

        // 6. Last Vitals resolution (scan recent visits or patient record)
        let lastVitals = null;
        for (const v of latestVisits) {
            if (v.bloodPressure || v.pulseRate || v.temperature || v.saturation || v.weight) {
                lastVitals = {
                    bloodPressure: v.bloodPressure || null,
                    pulseRate: v.pulseRate ? Number(v.pulseRate) : null,
                    temperature: v.temperature ? Number(v.temperature) : null,
                    saturation: v.saturation ? Number(v.saturation) : null,
                    weight: v.weight ? Number(v.weight) : (patient.weight ? Number(patient.weight) : null),
                    height: v.height ? Number(v.height) : (patient.height ? Number(patient.height) : null),
                    recordedAt: v.visitDate
                };
                break;
            }
        }
        if (!lastVitals && (patient.weight || patient.height)) {
            lastVitals = {
                bloodPressure: null,
                pulseRate: null,
                temperature: null,
                saturation: null,
                weight: patient.weight ? Number(patient.weight) : null,
                height: patient.height ? Number(patient.height) : null,
                recordedAt: patient.updatedAt
            };
        }

        // 7. Overall counts
        const [visitsCount, admissionsCount, billsCount, ordersCount, followUpsCount] = await Promise.all([
            prisma.oPVisit.count({ where: { patientId } }).catch(() => 0),
            prisma.admission.count({ where: { patientId } }).catch(() => 0),
            prisma.bill.count({ where: { patientId } }).catch(() => 0),
            prisma.diagnosticOrder.count({ where: { patientId } }).catch(() => 0),
            prisma.patientFollowUp.count({ where: { patientId } }).catch(() => 0)
        ]);

        // Phone masking helper (e.g. 98xxxxxx01)
        const rawPhone = patient.phone || '';
        let phoneMasked = rawPhone;
        if (rawPhone.length >= 8) {
            phoneMasked = `${rawPhone.slice(0, 2)}xxxxxx${rawPhone.slice(-2)}`;
        }

        const fullName = `${patient.title ? patient.title + ' ' : ''}${patient.firstName} ${patient.lastName || ''}`.trim();

        // Follow-up due calculation
        let followUpDuePayload = null;
        if (upcomingFollowUp) {
            const schDate = new Date(upcomingFollowUp.scheduledDate);
            const isOverdue = schDate < startOfToday;
            const docName = upcomingFollowUp.createdBy ? `Dr. ${upcomingFollowUp.createdBy.firstName} ${upcomingFollowUp.createdBy.lastName || ''}`.trim() : null;
            followUpDuePayload = {
                id: upcomingFollowUp.id,
                scheduledDate: upcomingFollowUp.scheduledDate,
                isOverdue,
                notes: upcomingFollowUp.notes,
                doctor: docName
            };
        }

        let nextAppointmentPayload = null;
        if (upcomingAppointment) {
            const docName = upcomingAppointment.doctor ? `Dr. ${upcomingAppointment.doctor.firstName} ${upcomingAppointment.doctor.lastName || ''}`.trim() : null;
            nextAppointmentPayload = {
                id: upcomingAppointment.id,
                appointmentDate: upcomingAppointment.appointmentDate,
                timeSlot: upcomingAppointment.appointmentTime || null,
                type: upcomingAppointment.type,
                status: upcomingAppointment.status,
                doctor: docName
            };
        }

        const summaryData = {
            patient: {
                id: patient.id,
                patientId: patient.patientId,
                name: fullName,
                firstName: patient.firstName,
                lastName: patient.lastName,
                title: patient.title,
                age: patient.age,
                gender: patient.gender,
                dateOfBirth: patient.dateOfBirth,
                bloodGroup: patient.bloodGroup,
                phone: rawPhone,
                phoneMasked,
                alternatePhone: patient.alternatePhone,
                email: patient.email,
                address: patient.address,
                city: patient.city,
                state: patient.state,
                pincode: patient.pincode,
                height: patient.height,
                weight: patient.weight,
                emergencyContactName: patient.emergencyContactName,
                emergencyContactPhone: patient.emergencyContactPhone
            },
            alerts: {
                hasKnownAllergies: allergies.length > 0,
                allergies: allergies.map(a => ({
                    id: a.id,
                    type: a.allergyType,
                    allergenName: a.allergenName || a.allergyType,
                    severity: a.severity || 'MODERATE',
                    reaction: a.reaction
                })),
                conditions,
                regularMedications: regularMeds.map(r => ({
                    id: r.id,
                    medicationName: r.medicationName,
                    dosage: r.dosage,
                    frequency: r.frequency,
                    prescribedFor: r.reason || null,
                    startDate: r.startDate,
                    isActive: r.isActive
                }))
            },
            today: todayVisitPayload,
            activeAdmission: activeAdmissionPayload,
            pending: {
                outstandingAmount: Math.round(totalOutstanding),
                unpaidRequests: pendingCashierRequests.length,
                testsPending: pendingTestsCount,
                followUpDue: followUpDuePayload
            },
            lastVitals,
            nextAppointment: nextAppointmentPayload,
            counts: {
                visits: visitsCount,
                admissions: admissionsCount,
                bills: billsCount,
                diagnosticOrders: ordersCount,
                followUps: followUpsCount
            }
        };

        return NextResponse.json({
            success: true,
            data: summaryData
        });
    } catch (error: any) {
        console.error('Error fetching patient summary:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to fetch patient summary',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
