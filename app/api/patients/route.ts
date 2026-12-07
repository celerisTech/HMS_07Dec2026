import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { BloodGroup } from 'prisma-client-custom';
import { calculateAge } from '@/lib/utils/date';
import { syncPatientToBillingLedger } from '@/lib/services/billing-ledger.service';
import { writeAudit } from '@/lib/services/audit.service';
import { getClientIp } from '@/lib/rate-limiter';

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
        const search = searchParams.get('search') || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10));
        const skip = (page - 1) * limit;

        // Parse search query for smart filtering (Name, Phone, Address, Patient ID)
        const searchParts = search ? search.split(',').map(part => part.trim()) : [];

        let where: any = {};

        if (searchParts.length > 0 && searchParts[0]) {
            const rawQuery = searchParts[0].trim();
            const digits = rawQuery.replace(/\D/g, '');
            const alphanumeric = rawQuery.replace(/[^a-zA-Z0-9]/g, '');

            const orConditions: any[] = [
                { patientId: { contains: rawQuery } },
                { firstName: { contains: rawQuery } },
                { lastName: { contains: rawQuery } },
                { phone: { contains: rawQuery } },
                { alternatePhone: { contains: rawQuery } },
                { email: { contains: rawQuery } },
                { idProofNumber: { contains: rawQuery } },
            ];

            if (alphanumeric && alphanumeric !== rawQuery) {
                orConditions.push({ patientId: { contains: alphanumeric } });
            }

            if (digits && digits.length >= 1) {
                orConditions.push({ phone: { contains: digits } });
                orConditions.push({ alternatePhone: { contains: digits } });
                orConditions.push({ patientId: { contains: digits } });
                orConditions.push({ idProofNumber: { contains: digits } });
            }

            // Also check multi-word queries like "Murali Tharan"
            const words = rawQuery.split(/\s+/).filter(Boolean);
            if (words.length > 1) {
                orConditions.push({
                    AND: words.map(w => ({
                        OR: [
                            { firstName: { contains: w } },
                            { lastName: { contains: w } },
                            { patientId: { contains: w } },
                            { phone: { contains: w } },
                        ]
                    }))
                });
            }

            where.OR = orConditions;

            // Second part: Phone filter
            if (searchParts.length > 1 && searchParts[1]) {
                const phoneQuery = searchParts[1].replace(/\D/g, '') || searchParts[1];
                where.phone = { contains: phoneQuery };
            }

            // Third part: Address filter
            if (searchParts.length > 2 && searchParts[2]) {
                const addressQuery = searchParts[2];
                where.address = { contains: addressQuery };
            }
        }

        const [patients, total] = await Promise.all([
            prisma.patient.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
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
            prisma.patient.count({ where }),
        ]);

        const formattedPatients = patients.map(p => ({
            ...p,
            age: p.dateOfBirth ? calculateAge(p.dateOfBirth) : p.age,
        }));

        return NextResponse.json({
            success: true,
            data: formattedPatients,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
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

        // Generate patient ID inside a transaction with a row-level lock
        // This prevents race conditions when multiple staff register patients simultaneously
        const patientId = await prisma.$transaction(async (tx) => {
            const result = await tx.$queryRaw<[{ nextId: number }]>`
                SELECT COALESCE(MAX(CAST(SUBSTRING(patientId, 4) AS UNSIGNED)), 0) + 1 AS nextId
                FROM patients
                FOR UPDATE
            `;
            const nextId = result[0]?.nextId ?? 1;
            return `PAT${String(nextId).padStart(6, '0')}`;
        });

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
            const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const count = await prisma.cashierPaymentRequest.count({
                where: {
                    createdAt: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0)),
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
