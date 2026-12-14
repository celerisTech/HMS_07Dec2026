import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { BloodGroup } from 'prisma-client-custom';
import { calculateAge } from '@/lib/utils/date';
import { syncPatientToBillingLedger } from '@/lib/services/billing-ledger.service';
import { writeAudit } from '@/lib/services/audit.service';
import { getClientIp } from '@/lib/rate-limiter';
import { serverCache } from '@/lib/services/server-cache.service';
import { getNextSequenceValue } from '@/lib/services/sequence.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalTodayYMD } from '@/lib/utils/time';

const bloodGroupMap: Record<string, BloodGroup> = {
    'A+': BloodGroup.A_POSITIVE,
    'A-': BloodGroup.A_NEGATIVE,
    'B+': BloodGroup.B_POSITIVE,
    'B-': BloodGroup.B_NEGATIVE,
    'AB+': BloodGroup.AB_POSITIVE,
    'AB-': BloodGroup.AB_NEGATIVE,
    'O+': BloodGroup.O_POSITIVE,
    'O-': BloodGroup.O_NEGATIVE,
};

async function _hms_GET(request: NextRequest) {
    // Dynamic import to ensure fresh runtime evaluation
    try {
        const searchParams = request.nextUrl.searchParams;
        const forceFresh = searchParams.get('fresh') === 'true';
        const cacheKey = `patients:list:${searchParams.toString()}`;

        const payload = await serverCache.getOrSet(cacheKey, async () => {
        const search = searchParams.get('search') || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10));
        const cursorParam = searchParams.get('cursor') || '';
        const skipCount = searchParams.get('skipCount') === 'true';
        const skip = cursorParam ? 0 : (page - 1) * limit;

        // Parse search query for index-friendly filtering (Name, Phone, Address, Patient ID)
        const searchParts = search ? search.split(',').map(part => part.trim()) : [];

        let where: any = {};

        if (searchParts.length > 0 && searchParts[0]) {
            const rawQuery = searchParts[0].trim();
            const digits = rawQuery.replace(/\D/g, '');
            const alphanumeric = rawQuery.replace(/[^a-zA-Z0-9]/g, '');
            const isNumericOnly = digits.length >= 4 && digits.length === rawQuery.replace(/[\s+-]/g, '').length;
            const isPatientCode = /^pat/i.test(rawQuery);

            const orConditions: any[] = [];

            if (isPatientCode) {
                orConditions.push({ patientId: { startsWith: rawQuery.toUpperCase() } });
                if (alphanumeric && alphanumeric !== rawQuery) {
                    orConditions.push({ patientId: { startsWith: alphanumeric.toUpperCase() } });
                }
            } else if (isNumericOnly) {
                orConditions.push({ phone: { startsWith: digits } });
                orConditions.push({ alternatePhone: { startsWith: digits } });
                orConditions.push({ patientId: { startsWith: rawQuery } });
            } else {
                const words = rawQuery.split(/\s+/).filter(Boolean);
                if (words.length > 1) {
                    orConditions.push({
                        AND: words.map(w => ({
                            OR: [
                                { firstName: { startsWith: w } },
                                { lastName: { startsWith: w } },
                                { patientId: { startsWith: w } },
                                { phone: { startsWith: w } },
                            ]
                        }))
                    });
                } else {
                    orConditions.push(
                        { patientId: { startsWith: rawQuery } },
                        { firstName: { startsWith: rawQuery } },
                        { lastName: { startsWith: rawQuery } },
                        { phone: { startsWith: rawQuery } },
                        { email: { startsWith: rawQuery } }
                    );
                    if (digits.length >= 4) {
                        orConditions.push({ phone: { startsWith: digits } });
                        orConditions.push({ alternatePhone: { startsWith: digits } });
                    }
                }
            }

            where.OR = orConditions;

            // Second part: Phone filter
            if (searchParts.length > 1 && searchParts[1]) {
                const phoneQuery = searchParts[1].replace(/\D/g, '') || searchParts[1];
                where.phone = { startsWith: phoneQuery };
            }

            // Third part: Address filter
            if (searchParts.length > 2 && searchParts[2]) {
                const addressQuery = searchParts[2];
                where.address = { contains: addressQuery };
            }
        }

        // Optional keyset cursor (`<createdAtIso>|<id>`) for O(log N) deep pagination on 10M+ rows
        let findWhere: any = where;
        if (cursorParam && cursorParam.includes('|')) {
            const [tsStr, cursorId] = cursorParam.split('|');
            const cursorDate = new Date(tsStr);
            if (!isNaN(cursorDate.getTime()) && cursorId) {
                findWhere = {
                    AND: [
                        where,
                        {
                            OR: [
                                { createdAt: { lt: cursorDate } },
                                { AND: [{ createdAt: cursorDate }, { id: { lt: cursorId } }] },
                            ],
                        },
                    ],
                };
            }
        }

        const [patients, total] = await Promise.all([
            prisma.patient.findMany({
                where: findWhere,
                skip,
                take: limit,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                select: {
                    id: true,
                    patientId: true,
                    firstName: true,
                    lastName: true,
                    dateOfBirth: true,
                    age: true,
                    gender: true,
                    phone: true,
                    email: true,
                    city: true,
                    district: true,
                    patientType: true,
                    referredBy: true,
                    idProofType: true,
                    idProofNumber: true,
                    createdAt: true,
                },
            }),
            skipCount ? Promise.resolve(-1) : prisma.patient.count({ where }),
        ]);

        const formattedPatients = patients.map(p => ({
            ...p,
            age: p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age,
        }));

        const lastItem = patients[patients.length - 1];
        const nextCursor = lastItem && patients.length === limit
            ? `${new Date(lastItem.createdAt).toISOString()}|${lastItem.id}`
            : null;

        return {
            success: true,
            data: formattedPatients,
            pagination: {
                total: total >= 0 ? total : formattedPatients.length,
                page,
                limit,
                totalPages: total >= 0 ? Math.ceil(total / limit) : page,
                nextCursor,
            },
        };
        }, { freshTtlMs: 20_000, staleTtlMs: 180_000, forceFresh });

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error fetching patients:', error);

        // Provide more detailed error information
        const errorMessage = error?.message || 'Failed to fetch patients';
        const isPrismaError = error?.code?.startsWith('P') || error?.name?.includes('Prisma');

        return NextResponse.json(
            {
                success: false,
                error: isPrismaError
                    ? 'Database connection error. Please check your database configuration.'
                    : errorMessage

            },
            { status: 500 }
        );
    }
}

async function _hms_POST(request: NextRequest) {
    // Helper to capitalize the first letter of each word
    const capitalizeWords = (str: any) => {
        if (!str || typeof str !== 'string') return str;
        return str
            .split(' ')
            .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
            .join(' ');
    };

    try {
        const body = await request.json();

        // Generate patient ID via lock-free single-row atomic sequence (zero table scan / FOR UPDATE lock)
        const nextId = await getNextSequenceValue('PAT', async () => {
            const result = await prisma.$queryRaw<[{ maxId: number | bigint }]>`
                SELECT COALESCE(MAX(CAST(SUBSTRING(patientId, 4) AS UNSIGNED)), 0) AS maxId
                FROM patients
                WHERE patientId LIKE 'PAT%'
            `;
            return Number(result[0]?.maxId ?? 0);
        });
        const patientId = `PAT${String(nextId).padStart(6, '0')}`;

        let age = body.age ? parseInt(body.age) : null;
        let dateOfBirth: Date | undefined;

        if (body.dateOfBirth) {
            const dob = new Date(body.dateOfBirth);
            if (!isNaN(dob.getTime())) {
                dateOfBirth = dob;
                // Recalculate age from DOB to ensure accuracy if DOB is provided
                age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
            }
        }

        // Validate 10-digit phone numbers (allow placeholder for emergency unknown casualty arrivals)
        const isUnknownEmergency = (body.firstName || '').toLowerCase() === 'unknown' || body.isEmergencyUnknown === true;
        let cleanPhone = (body.phone || '').trim().replace(/\D/g, '');
        if (isUnknownEmergency && (!cleanPhone || cleanPhone === '9999999999' || cleanPhone === '0000000000')) {
            cleanPhone = '0000000000';
        } else
        if (cleanPhone.length !== 10) {
            return NextResponse.json(
                { success: false, error: 'Phone number must be exactly 10 digits' },
                { status: 400 }
            );
        }

        let cleanAlternatePhone: string | null = null;
        if (body.alternatePhone && typeof body.alternatePhone === 'string' && body.alternatePhone.trim() !== '') {
            const altDigits = body.alternatePhone.trim().replace(/\D/g, '');
            if (altDigits.length !== 10) {
                return NextResponse.json(
                    { success: false, error: 'Alternate phone must be exactly 10 digits' },
                    { status: 400 }
                );
            }
            cleanAlternatePhone = altDigits;
        }

        let cleanEmergencyPhone: string | null = null;
        if (body.emergencyContactPhone && typeof body.emergencyContactPhone === 'string' && body.emergencyContactPhone.trim() !== '') {
            const emDigits = body.emergencyContactPhone.trim().replace(/\D/g, '');
            if (emDigits.length !== 10) {
                return NextResponse.json(
                    { success: false, error: 'Emergency contact phone must be exactly 10 digits' },
                    { status: 400 }
                );
            }
            cleanEmergencyPhone = emDigits;
        }

        // Create patient with related data
        const patient = await prisma.patient.create({
            data: {
                patientId,
                title: body.title || null,
                firstName: capitalizeWords(body.firstName),
                lastName: capitalizeWords(body.lastName),
                dateOfBirth: dateOfBirth,
                age: age,
                gender: body.gender,
                bloodGroup: body.bloodGroup ? bloodGroupMap[body.bloodGroup] : null,
                height: body.height ? parseFloat(body.height) : null,
                weight: body.weight ? parseFloat(body.weight) : null,
                patientType: body.patientType || 'Walk-in',
                referredBy: body.referredBy ? capitalizeWords(body.referredBy) : null,
                idProofType: body.idProofType || null,
                idProofNumber: body.idProofNumber ? body.idProofNumber.trim() : null,
                phone: cleanPhone,
                alternatePhone: cleanAlternatePhone,
                email: body.email && body.email.trim() !== '' ? body.email.trim() : null,
                address: capitalizeWords(body.address) || null,
                city: capitalizeWords(body.city) || null,
                district: capitalizeWords(body.district) || null,
                state: capitalizeWords(body.state) || null,
                pincode: body.pincode || null,
                emergencyContactName: capitalizeWords(body.emergencyContactName) || null,
                emergencyContactPhone: cleanEmergencyPhone,
                emergencyContactRelation: capitalizeWords(body.emergencyContactRelation) || null,
                medicalHistory: body.medicalHistory && (
                    (body.medicalHistory.preExistingDiseases?.trim()) ||
                    (body.medicalHistory.chronicConditions?.trim()) ||
                    (body.medicalHistory.pastSurgeries?.trim()) ||
                    (body.medicalHistory.familyMedicalHistory?.trim())
                )
                    ? {
                        create: {
                            preExistingDiseases: body.medicalHistory.preExistingDiseases?.trim() || null,
                            chronicConditions: body.medicalHistory.chronicConditions?.trim() || null,
                            pastSurgeries: body.medicalHistory.pastSurgeries?.trim() || null,
                            familyMedicalHistory: body.medicalHistory.familyMedicalHistory?.trim() || null,
                        },
                    }
                    : undefined,
                regularMedications: body.medications?.length
                    ? {
                        create: body.medications.map((med: any) => ({
                            medicationName: med.medicationName,
                            dosage: med.dosage || null,
                            frequency: med.frequency || null,
                            reason: med.reason || null,
                            startDate: med.startDate && med.startDate !== '' ? new Date(med.startDate) : null,
                            endDate: med.endDate && med.endDate !== '' ? new Date(med.endDate) : null,
                            isActive: med.isActive ?? true,
                        })),
                    }
                    : undefined,
                allergies: body.allergies?.length
                    ? {
                        create: body.allergies.map((allergy: any) => ({
                            allergyType: allergy.allergyType,
                            allergenName: allergy.allergenName,
                            reaction: allergy.reaction || null,
                            severity: allergy.severity || null,
                        })),
                    }
                    : undefined,
            },
            include: {
                medicalHistory: true,
                regularMedications: true,
                allergies: true,
            },
        });

        // Automatically sync new patient to Billing Ledger table in same database
        await syncPatientToBillingLedger(patient);

        // If there's a registration fee, create a payment request for the cashier (ONLY for OP upfront registrations)
        // For IP, patients are not charged upfront at cashier; the fee is deferred & added into their IP billing ledger upon admission
        const isIPDeferred = body.isIPMode === true || body.deferToIPBilling === true;
        if (body.registrationFee && parseFloat(body.registrationFee) > 0 && !isIPDeferred) {
            const hospitalTz = await getServerHospitalTimezone();
            const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
            const startOfDay = getHospitalDayRange(new Date(), hospitalTz).start;
            const count = await prisma.cashierPaymentRequest.count({
                where: {
                    createdAt: {
                        gte: startOfDay,
                    }
                }
            });
            const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
            const requestNumber = `REQ-${dateStr}-${(count + 1).toString().padStart(3, '0')}-${randomStr}`;

            await prisma.cashierPaymentRequest.create({
                data: {
                    requestNumber,
                    requestType: 'NEW_PATIENT',
                    patientId: patient.id,
                    patientName: `${patient.firstName} ${patient.lastName}`,
                    amount: parseFloat(body.registrationFee),
                    status: 'PENDING',
                    requestedBy: 'SYSTEM', // Or from session if available
                }
            });
        }

        // Record audit trail for patient creation [H6]
        const caller = (request as any).user;
        writeAudit({
            userId: caller?.id || null,
            username: caller?.username || 'STAFF',
            role: caller?.role || 'EMPLOYEE',
            action: 'PATIENT_CREATE',
            entity: 'PATIENT',
            entityId: patient.id,
            after: {
                patientId: patient.patientId,
                name: `${patient.firstName} ${patient.lastName}`,
                phone: patient.phone,
                gender: patient.gender,
            },
            ip: getClientIp(request),
        });

        return NextResponse.json({
            success: true,
            data: patient,
            message: 'Patient registered successfully',
        });
    } catch (error: any) {
        console.error('Error creating patient:', error);

        // Provide more detailed error information
        const errorMessage = error?.message || 'Failed to register patient';
        const isPrismaError = error?.code?.startsWith('P') || error?.name?.includes('Prisma');

        return NextResponse.json(
            {
                success: false,
                error: errorMessage + (isPrismaError ? ` (Prisma Error Code: ${error?.code})` : '')
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
