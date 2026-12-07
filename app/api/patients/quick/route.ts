import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { quickPatientSchema } from '@/lib/validations/quick-patient';
import { syncPatientToBillingLedger } from '@/lib/services/billing-ledger.service';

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

        // Validate input
        const validationResult = quickPatientSchema.safeParse(body);
        if (!validationResult.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: validationResult.error.errors[0].message,
                },
                { status: 400 }
            );
        }

        const data = validationResult.data;

        // Generate patient ID
        const lastPatient = await prisma.patient.findFirst({
            orderBy: { createdAt: 'desc' },
            select: { patientId: true },
        });

        let nextId = 1;
        if (lastPatient?.patientId) {
            const lastIdNumber = parseInt(lastPatient.patientId.replace('PAT', ''), 10);
            if (!isNaN(lastIdNumber)) {
                nextId = lastIdNumber + 1;
            }
        }
        const patientId = `PAT${String(nextId).padStart(6, '0')}`;

        // Calculate approximate date of birth from age
        const age = parseInt(String(data.age), 10);
        const currentYear = new Date().getFullYear();
        const birthYear = currentYear - age;
        const approximateDOB = new Date(birthYear, 0, 1); // January 1st of birth year

        // Create patient with minimal data
        const patient = await prisma.patient.create({
            data: {
                patientId,
                title: data.title || null,
                firstName: capitalizeWords(data.firstName) as string,
                lastName: capitalizeWords(data.lastName) as string,
                dateOfBirth: approximateDOB,
                age: age,
                gender: data.gender,
                phone: data.phone,
                address: (capitalizeWords(data.address) as string) || null,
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
                phone: true,
                email: true,
                address: true,
            },
        });

        // Automatically sync new patient to Billing Ledger
        await syncPatientToBillingLedger({
            patientId: patient.patientId,
            firstName: patient.firstName,
            lastName: patient.lastName,
            phone: patient.phone,
            email: patient.email,
            address: patient.address,
        });

        // If there's a registration fee, create a payment request for the cashier
        if (data.registrationFee && parseFloat(String(data.registrationFee)) > 0) {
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
                    amount: parseFloat(String(data.registrationFee)),
                    status: 'PENDING',
                    requestedBy: 'SYSTEM',
                }
            });
        }

        return NextResponse.json({
            success: true,
            data: patient,
            message: 'Patient registered successfully',
        });
    } catch (error: any) {
        console.error('Error creating patient:', error);

        const errorMessage = error?.message || 'Failed to register patient';
        const isPrismaError = error?.code?.startsWith('P') || error?.name?.includes('Prisma');

        return NextResponse.json(
            {
                success: false,
                error: errorMessage + (isPrismaError ? ` (Database Error)` : ''),
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
