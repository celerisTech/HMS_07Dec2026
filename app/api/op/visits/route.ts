import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { createOPVisitSchema, opVisitQuerySchema } from '@/lib/validations/op-visit';
import { OPVisitStatus } from 'prisma-client-custom';
import { serverCache } from '@/lib/services/server-cache.service';

function invalidateOpVisitsCache() {
    serverCache.invalidatePrefix('op:');
}

/**
 * Robust date parser supporting YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, YYYY/MM/DD, and ISO strings.
 * Never throws or produces 'Invalid Date'. Returns null if parsing fails.
 */
function parseDateParam(dateStr?: string): Date | null {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const trimmed = dateStr.trim();
    if (!trimmed) return null;

    // 1. Check DD-MM-YYYY or DD/MM/YYYY (common in Indian / UK format)
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
        const day = parseInt(dmyMatch[1], 10);
        const month = parseInt(dmyMatch[2], 10) - 1;
        const year = parseInt(dmyMatch[3], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d;
    }

    // 2. Check YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymdMatch) {
        const year = parseInt(ymdMatch[1], 10);
        const month = parseInt(ymdMatch[2], 10) - 1;
        const day = parseInt(ymdMatch[3], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d;
    }

    // 3. Fallback to native Date
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
}

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const cacheKey = `op:visits:${searchParams.toString()}`;
        const forceFresh = searchParams.get('fresh') === 'true';

        const payload = await serverCache.getOrSet(cacheKey, async () => {

        // Helper to convert null or empty/whitespace string to undefined
        const getParam = (key: string) => {
            const value = searchParams.get(key);
            if (value === null) return undefined;
            const trimmed = value.trim();
            return trimmed === '' ? undefined : trimmed;
        };

        const query = {
            page: getParam('page') || '1',
            limit: getParam('limit') || '20',
            date: getParam('date'),
            startDate: getParam('startDate'),
            endDate: getParam('endDate'),
            doctorId: getParam('doctorId'),
            patientId: getParam('patientId'),
            status: getParam('status') as OPVisitStatus | undefined,
            station: getParam('station'),
            search: getParam('search'),
            includeUnpaid: getParam('includeUnpaid'),
        };

        const validatedQuery = opVisitQuerySchema.parse(query);
        const page = Math.max(1, parseInt(validatedQuery.page));
        const limit = Math.min(Math.max(1, parseInt(validatedQuery.limit)), 100);
        const skip = (page - 1) * limit;
        const cursor = getParam('cursor');
        const skipCount = getParam('skipCount') === 'true';

        const where: any = {};

        // Robust date filter - support both single date and date range in any format (YYYY-MM-DD, DD-MM-YYYY, etc.)
        const parsedStartDate = parseDateParam(validatedQuery.startDate);
        const parsedEndDate = parseDateParam(validatedQuery.endDate);
        const parsedSingleDate = parseDateParam(validatedQuery.date);

        if (parsedStartDate && parsedEndDate) {
            let start = new Date(parsedStartDate);
            start.setHours(0, 0, 0, 0);
            let end = new Date(parsedEndDate);
            end.setHours(23, 59, 59, 999);

            // If user selected inverted dates (e.g. from > to), swap them automatically
            if (start > end) {
                const temp = start;
                start = end;
                end = temp;
                end.setHours(23, 59, 59, 999);
            }

            where.visitDate = {
                gte: start,
                lte: end,
            };
        } else if (parsedStartDate) {
            const start = new Date(parsedStartDate);
            start.setHours(0, 0, 0, 0);
            where.visitDate = {
                gte: start,
            };
        } else if (parsedEndDate) {
            const end = new Date(parsedEndDate);
            end.setHours(23, 59, 59, 999);
            where.visitDate = {
                lte: end,
            };
        } else if (parsedSingleDate) {
            const date = new Date(parsedSingleDate);
            date.setHours(0, 0, 0, 0);
            const nextDay = new Date(date);
            nextDay.setDate(nextDay.getDate() + 1);
            where.visitDate = {
                gte: date,
                lt: nextDay,
            };
        }
        // Doctor filter
        if (validatedQuery.doctorId) {
            where.doctorId = validatedQuery.doctorId;
        }

        // Patient filter
        if (validatedQuery.patientId) {
            where.patientId = validatedQuery.patientId;
        }
        // Status filter
        if (validatedQuery.status) {
            where.status = validatedQuery.status;
        }
        // Station filter
        if (validatedQuery.station) {
            where.currentStation = validatedQuery.station;
        }
        // Search filter (by token number, phone, or prefix of patient/doctor name & UHID — index-friendly on 10M+ rows)
        if (validatedQuery.search) {
            const searchStr = validatedQuery.search.trim();
            const isPureDigits = /^\d+$/.test(searchStr);
            const searchNum = isPureDigits ? parseInt(searchStr, 10) : NaN;
            if (isPureDigits && searchStr.length <= 4 && !isNaN(searchNum)) {
                where.tokenNumber = searchNum;
            } else if (isPureDigits && searchStr.length >= 5) {
                where.patient = { phone: { startsWith: searchStr } };
            } else {
                where.OR = [
                    {
                        patient: {
                            OR: [
                                { patientId: { startsWith: searchStr } },
                                { firstName: { startsWith: searchStr } },
                                { lastName: { startsWith: searchStr } },
                            ],
                        },
                    },
                    {
                        doctor: {
                            OR: [
                                { firstName: { startsWith: searchStr } },
                                { lastName: { startsWith: searchStr } },
                            ],
                        },
                    },
                ];
            }
        }
        // Filter out unpaid visits (those still awaiting payment at cashier counter) unless explicitly requested via includeUnpaid === 'true' or station === 'BILLING'
        if (validatedQuery.includeUnpaid !== 'true' && validatedQuery.station !== 'BILLING') {
            where.AND = [
                ...(Array.isArray(where.AND) ? where.AND : (where.AND ? [where.AND] : [])),
                {
                    NOT: {
                        currentStation: 'BILLING',
                        status: 'REGISTERED',
                    },
                },
                {
                    OR: [
                        {
                            bills: {
                                some: {
                                    paymentStatus: { in: ['PAID', 'paid'] }
                                }
                            }
                        },
                        {
                            status: { in: ['IN_PROGRESS', 'COMPLETED'] },
                            currentStation: { not: 'BILLING' }
                        }
                    ]
                }
            ];
        }
        // Type assertion needed until Prisma client is regenerated
        // Check if oPVisit model exists in Prisma client
        if (!prisma.oPVisit) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'OPVisit model not available. Please run: npx prisma generate',
                },
                { status: 500 }
            );
        }

        const [visits, total] = await Promise.all([
            prisma.oPVisit.findMany({
                where,
                ...(cursor ? { cursor: { id: cursor }, skip: 1 } : { skip }),
                take: limit,
                orderBy: [
                    { visitDate: 'desc' },
                    { tokenNumber: 'asc' },
                ],
                include: {
                    patient: {
                        select: {
                            id: true,
                            patientId: true,
                            firstName: true,
                            lastName: true,
                            phone: true,
                            gender: true,
                            dateOfBirth: true,
                        },
                    },
                    doctor: {
                        select: {
                            id: true,
                            employeeCode: true,
                            firstName: true,
                            lastName: true,
                            specialization: true,
                            consultationFee: true,
                        },
                    },
                    diagnosticOrders: {
                        select: {
                            id: true,
                            status: true,
                            createdAt: true,
                            items: {
                                select: {
                                    id: true,
                                    bodyPart: true,
                                    scanType: true,
                                    cost: true,
                                    status: true,
                                }
                            }
                        }
                    },
                    paymentRequests: {
                        select: {
                            id: true,
                            requestNumber: true,
                            requestType: true,
                            amount: true,
                            status: true,
                            paymentMode: true,
                            invoiceNumber: true,
                            registrationFee: true,
                            notes: true,
                            confirmedAt: true,
                            createdAt: true,
                        }
                    },
                    bills: {
                        select: {
                            id: true,
                            billNumber: true,
                            billType: true,
                            subtotal: true,
                            discountAmount: true,
                            gstAmount: true,
                            totalAmount: true,
                            netAmount: true,
                            paymentStatus: true,
                            paymentMode: true,
                            billDate: true,
                            items: {
                                select: {
                                    id: true,
                                    description: true,
                                    quantity: true,
                                    unitPrice: true,
                                    amount: true,
                                }
                            }
                        }
                    },
                    prescriptions: {
                        select: {
                            id: true,
                            status: true,
                            createdAt: true,
                            items: {
                                select: {
                                    id: true,
                                    medicineName: true,
                                    dosage: true,
                                    frequency: true,
                                    duration: true,
                                    instructions: true,
                                }
                            }
                        }
                    },
                    billingItems: {
                        select: {
                            id: true,
                            description: true,
                            amount: true,
                            paymentMode: true,
                            createdAt: true,
                        }
                    }
                },
            }),
            skipCount ? Promise.resolve(-1) : prisma.oPVisit.count({ where }),
        ]);

        const nextCursor = visits.length === limit ? visits[visits.length - 1]?.id ?? null : null;

        return {
            success: true,
            data: visits,
            pagination: {
                total,
                page,
                limit,
                totalPages: total >= 0 ? Math.ceil(total / limit) : null,
                nextCursor,
            },
        };
        }, { freshTtlMs: 20_000, staleTtlMs: 180_000, forceFresh });

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error fetching OP visits:', error?.message || String(error));
        console.error('Error stack:', error?.stack);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch OP visits',
            },
            { status: 500 }
        );
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        invalidateOpVisitsCache();
        const body = await request.json();
        const validatedData = createOPVisitSchema.parse(body);

        // Parse visit date
        const visitDate = new Date(validatedData.visitDate);
        visitDate.setHours(0, 0, 0, 0);

        // Get the day of week
        const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
        const dayOfWeek = dayNames[visitDate.getDay()] as any;

        // Fetch doctor availability, last token, patient, doctor, and pending registration fee in parallel
        const nextDay = new Date(visitDate);
        nextDay.setDate(nextDay.getDate() + 1);

        const [availability, lastVisit, patient, doctor, pendingRegRequest] = await Promise.all([
            prisma.doctorAvailability.findUnique({
                where: {
                    doctorId_dayOfWeek: {
                        doctorId: validatedData.doctorId,
                        dayOfWeek,
                    },
                },
            }),
            prisma.oPVisit.findFirst({
                where: {
                    doctorId: validatedData.doctorId,
                    visitDate: {
                        gte: new Date(visitDate),
                        lt: nextDay,
                    },
                },
                orderBy: {
                    tokenNumber: 'desc',
                },
                select: {
                    tokenNumber: true,
                },
            }),
            prisma.patient.findUnique({
                where: { id: validatedData.patientId },
                select: { id: true, firstName: true, lastName: true },
            }),
            prisma.employee.findUnique({
                where: { id: validatedData.doctorId },
                select: { id: true, firstName: true, lastName: true, employeeType: true, employmentStatus: true, consultationFee: true },
            }),
            prisma.cashierPaymentRequest.findFirst({
                where: {
                    patientId: validatedData.patientId,
                    requestType: 'NEW_PATIENT',
                    status: 'PENDING',
                },
                orderBy: { createdAt: 'desc' },
            }),
        ]);

        if (!availability || !availability.isAvailable) {
            return NextResponse.json(
                { success: false, error: 'Doctor is not available on this day' },
                { status: 400 }
            );
        }

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        if (!doctor || doctor.employeeType !== 'DOCTOR' || doctor.employmentStatus !== 'ACTIVE') {
            return NextResponse.json(
                { success: false, error: 'Doctor not found or not active' },
                { status: 400 }
            );
        }

        // Create OP visit with optimistic retry on concurrent token collision (P2002)
        let tokenNumber = lastVisit ? lastVisit.tokenNumber + 1 : 1;
        let visit: any = null;
        for (let attempt = 0; attempt < 4; attempt++) {
            if (tokenNumber > availability.maxTokens) {
                return NextResponse.json(
                    {
                        success: false,
                        error: `Maximum tokens (${availability.maxTokens}) reached for this day`,
                    },
                    { status: 400 }
                );
            }
            try {
                visit = await prisma.oPVisit.create({
                    data: {
                        visitDate: new Date(visitDate),
                        tokenNumber,
                        patientId: validatedData.patientId,
                        doctorId: validatedData.doctorId,
                        visitType: validatedData.visitType || null,
                        chiefComplaint: validatedData.chiefComplaint || null,
                        notes: validatedData.notes || null,
                        weight: validatedData.weight || null,
                        height: validatedData.height || null,
                        bloodPressure: validatedData.bloodPressure || null,
                        saturation: validatedData.saturation || null,
                        pulseRate: validatedData.pulseRate || null,
                        status: 'REGISTERED',
                        currentStation: 'BILLING',
                    },
                    include: {
                        patient: {
                            select: {
                                id: true,
                                patientId: true,
                                firstName: true,
                                lastName: true,
                                phone: true,
                                gender: true,
                                dateOfBirth: true,
                            },
                        },
                        doctor: {
                            select: {
                                id: true,
                                employeeCode: true,
                                firstName: true,
                                lastName: true,
                                specialization: true,
                            },
                        },
                    },
                });
                break;
            } catch (createErr: any) {
                if (createErr?.code === 'P2002' && attempt < 3) {
                    const latest = await prisma.oPVisit.findFirst({
                        where: {
                            doctorId: validatedData.doctorId,
                            visitDate: { gte: new Date(visitDate), lt: nextDay },
                        },
                        orderBy: { tokenNumber: 'desc' },
                        select: { tokenNumber: true },
                    });
                    tokenNumber = latest ? latest.tokenNumber + 1 : tokenNumber + 1;
                    continue;
                }
                throw createErr;
            }
        }

        // If this OP registration originated from a scheduled appointment, mark it checked_in
        if (body.appointmentId) {
            await prisma.$executeRawUnsafe(
                `UPDATE hospital_appointments
                 SET status = 'checked_in', opVisitId = ?, tokenNumber = ?, patientId = COALESCE(?, patientId), checkedInAt = NOW(), updatedAt = NOW()
                 WHERE id = ?`,
                visit.id,
                visit.tokenNumber,
                validatedData.patientId,
                body.appointmentId
            ).catch((err) => console.warn('Could not link appointment check-in:', err));
        }

        // Sync medical history, medications, and allergies to patient
        try {
            if (validatedData.medicalHistory) {
                const existingHistory = await prisma.patientMedicalHistory.findFirst({
                    where: { patientId: validatedData.patientId },
                });
                if (existingHistory) {
                    await prisma.patientMedicalHistory.update({
                        where: { id: existingHistory.id },
                        data: {
                            preExistingDiseases: validatedData.medicalHistory.preExistingDiseases || null,
                            chronicConditions: validatedData.medicalHistory.chronicConditions || null,
                            pastSurgeries: validatedData.medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: validatedData.medicalHistory.familyMedicalHistory || null,
                        },
                    });
                } else if (validatedData.medicalHistory.preExistingDiseases || validatedData.medicalHistory.pastSurgeries) {
                    await prisma.patientMedicalHistory.create({
                        data: {
                            patientId: validatedData.patientId,
                            preExistingDiseases: validatedData.medicalHistory.preExistingDiseases || null,
                            chronicConditions: validatedData.medicalHistory.chronicConditions || null,
                            pastSurgeries: validatedData.medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: validatedData.medicalHistory.familyMedicalHistory || null,
                        },
                    });
                }
            }

            if (Array.isArray(validatedData.medications) && validatedData.medications.length > 0) {
                const incomingMeds = validatedData.medications;
                const existingMedIds = incomingMeds.filter((m: any) => m.id).map((m: any) => m.id);
                await prisma.patientRegularMedication.deleteMany({
                    where: {
                        patientId: validatedData.patientId,
                        id: { notIn: existingMedIds },
                    },
                });
                for (const med of incomingMeds) {
                    if (med.id) {
                        await prisma.patientRegularMedication.update({
                            where: { id: med.id },
                            data: {
                                medicationName: med.medicationName,
                                dosage: med.dosage || null,
                                frequency: med.frequency || null,
                                reason: med.reason || null,
                                isActive: med.isActive ?? true,
                            },
                        });
                    } else if (med.medicationName && med.medicationName.trim()) {
                        await prisma.patientRegularMedication.create({
                            data: {
                                patientId: validatedData.patientId,
                                medicationName: med.medicationName.trim(),
                                dosage: med.dosage || null,
                                frequency: med.frequency || null,
                                reason: med.reason || null,
                                isActive: med.isActive ?? true,
                            },
                        });
                    }
                }
            }

            if (Array.isArray(validatedData.allergies) && validatedData.allergies.length > 0) {
                const incomingAllergies = validatedData.allergies;
                const existingAllergyIds = incomingAllergies.filter((a: any) => a.id).map((a: any) => a.id);
                await prisma.patientAllergy.deleteMany({
                    where: {
                        patientId: validatedData.patientId,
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
                                patientId: validatedData.patientId,
                                allergyType: allergy.allergyType || 'Other',
                                allergenName: allergen,
                                severity: allergy.severity || null,
                                reaction: allergy.reaction || null,
                            },
                        });
                    }
                }
            }
        } catch (syncErr) {
            console.error('Error syncing patient clinical history during visit registration:', syncErr);
        }

        // Calculate Doctor Consultation Fee
        const doctorFee = validatedData.consultationFee !== undefined && validatedData.consultationFee !== null
            ? Number(validatedData.consultationFee)
            : (Number((doctor as any).consultationFee) || 0);

        let paymentRequest: any = null;

        if (pendingRegRequest) {
            // Patient has an unpaid registration fee request — combine doctor consultation fee and registration fee
            const regFee = Number(pendingRegRequest.amount) || 0;
            const totalAmount = doctorFee + regFee;

            paymentRequest = await prisma.cashierPaymentRequest.update({
                where: { id: pendingRegRequest.id },
                data: {
                    requestType: 'CONSULTATION',
                    opVisitId: visit.id,
                    doctorName: `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim(),
                    amount: totalAmount,
                    registrationFee: regFee > 0 ? regFee : null,
                    notes: regFee > 0
                        ? `Consultation Fee (₹${doctorFee}) + Registration Fee (₹${regFee})`
                        : `Consultation Fee (₹${doctorFee})`,
                    status: 'PENDING',
                },
            });
        } else if (doctorFee > 0) {
            // No pending registration fee (either already paid or not applicable), but doctor fee > 0
            const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
            const requestNumber = `REQ-${dateStr}-${Date.now().toString().slice(-4)}-${randomStr}`;

            paymentRequest = await prisma.cashierPaymentRequest.create({
                data: {
                    requestNumber,
                    requestType: 'CONSULTATION',
                    patientId: validatedData.patientId,
                    patientName: `${patient.firstName} ${patient.lastName}`,
                    opVisitId: visit.id,
                    doctorName: `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim(),
                    amount: doctorFee,
                    status: 'PENDING',
                    requestedBy: 'SYSTEM',
                },
            });
        } else {
            // Free visit or fee is 0, advance station directly
            await prisma.oPVisit.update({
                where: { id: visit.id },
                data: {
                    currentStation: 'CONSULTATION',
                    status: 'IN_PROGRESS',
                },
            });
        }

        return NextResponse.json({
            success: true,
            data: {
                ...visit,
                paymentRequest: paymentRequest ? {
                    id: paymentRequest.id,
                    requestNumber: paymentRequest.requestNumber,
                    amount: Number(paymentRequest.amount),
                    status: paymentRequest.status,
                    registrationFee: paymentRequest.registrationFee ? Number(paymentRequest.registrationFee) : undefined,
                } : undefined,
            },
            message: 'OP visit registered successfully',
        });
    } catch (error: any) {
        console.error('Error creating OP visit:', error);

        if (error?.name === 'ZodError') {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Validation error',
                    details: error.errors,
                },
                { status: 400 }
            );
        }

        if (error?.code === 'P2002') {
            return NextResponse.json(
                { success: false, error: 'Token number already exists for this doctor and date' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to register OP visit',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
