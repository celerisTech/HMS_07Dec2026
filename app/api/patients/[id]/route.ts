import { withAuth } from '@/lib/api-auth';
// app/api/patients/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { BloodGroup } from 'prisma-client-custom';
import { syncPatientToBillingLedger } from '@/lib/services/billing-ledger.service';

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

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: params.id },
                    { patientId: params.id }
                ]
            },
            include: {
                medicalHistory: {
                    orderBy: { createdAt: 'desc' }
                },
                regularMedications: {
                    orderBy: { isActive: 'desc' },
                },
                allergies: true,
            },
        });

        if (!patient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: patient,
        });
    } catch (error) {
        console.error('Error fetching patient:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch patient details' },
            { status: 500 }
        );
    }
}

async function _hms_PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    // Helper to capitalize the first letter of each word
    const capitalizeWords = (str: any) => {
        if (!str || typeof str !== 'string') return str;
        return str
            .split(' ')
            .map((word: string) => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
            .join(' ');
    };

    try {
        const body = await request.json();
        const existingPatient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: params.id },
                    { patientId: params.id },
                ],
            },
        });

        if (!existingPatient) {
            return NextResponse.json(
                { success: false, error: 'Patient not found' },
                { status: 404 }
            );
        }

        const patientId = existingPatient.id;

        // Calculate age from date of birth
        let dob: Date | undefined = undefined;
        let age: number | null | undefined = undefined;
        if (body.dateOfBirth) {
            const parsed = new Date(body.dateOfBirth);
            if (!isNaN(parsed.getTime())) {
                dob = parsed;
                age = Math.floor((Date.now() - parsed.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
            }
        }
        if (age === undefined && body.age !== undefined && body.age !== null && body.age !== '') {
            age = parseInt(String(body.age), 10);
        }
        const _ignoredDob = new Date();
        // age resolved above

        // Validate 10-digit phone numbers
        let cleanPhone: string | undefined = undefined;
        if (body.phone !== undefined) {
            const phoneDigits = (body.phone || '').trim().replace(/\D/g, '');
            const isUnknownPatient = existingPatient.firstName?.toLowerCase() === 'unknown' || (body.firstName || '').toLowerCase() === 'unknown';
            if (isUnknownPatient && (!phoneDigits || phoneDigits === '0000000000' || phoneDigits === '9999999999')) {
                cleanPhone = '0000000000';
            } else if (phoneDigits.length !== 10) {
                return NextResponse.json(
                    { success: false, error: 'Phone number must be exactly 10 digits' },
                    { status: 400 }
                );
            }
            cleanPhone = phoneDigits;
        }

        let cleanAlternatePhone: string | null | undefined = undefined;
        if (body.alternatePhone !== undefined) {
            if (body.alternatePhone && typeof body.alternatePhone === 'string' && body.alternatePhone.trim() !== '') {
                const altDigits = body.alternatePhone.trim().replace(/\D/g, '');
                if (altDigits.length !== 10) {
                    return NextResponse.json(
                        { success: false, error: 'Alternate phone must be exactly 10 digits' },
                        { status: 400 }
                    );
                }
                cleanAlternatePhone = altDigits;
            } else {
                cleanAlternatePhone = null;
            }
        }

        let cleanEmergencyPhone: string | null | undefined = undefined;
        if (body.emergencyContactPhone !== undefined) {
            if (body.emergencyContactPhone && typeof body.emergencyContactPhone === 'string' && body.emergencyContactPhone.trim() !== '') {
                const emDigits = body.emergencyContactPhone.trim().replace(/\D/g, '');
                if (emDigits.length !== 10) {
                    return NextResponse.json(
                        { success: false, error: 'Emergency contact phone must be exactly 10 digits' },
                        { status: 400 }
                    );
                }
                cleanEmergencyPhone = emDigits;
            } else {
                cleanEmergencyPhone = null;
            }
        }

        // Update patient in a transaction
        const result = await prisma.$transaction(async (tx) => {
            // Update patient basic info
            const patient = await tx.patient.update({
                where: { id: patientId },
                data: {
                    firstName: capitalizeWords(body.firstName) as string,
                    lastName: capitalizeWords(body.lastName) as string,
                    dateOfBirth: dob || (body.dateOfBirth ? new Date(body.dateOfBirth) : existingPatient.dateOfBirth),
                    age,
                    gender: body.gender,
                    bloodGroup: body.bloodGroup ? bloodGroupMap[body.bloodGroup] : null,
                    ...(body.height !== undefined ? { height: body.height ? parseFloat(body.height) : null } : {}),
                    ...(body.weight !== undefined ? { weight: body.weight ? parseFloat(body.weight) : null } : {}),
                    patientType: body.patientType || 'Walk-in',
                    referredBy: body.referredBy ? capitalizeWords(body.referredBy) : null,
                    ...(body.idProofType !== undefined ? { idProofType: body.idProofType || null } : {}),
                    ...(body.idProofNumber !== undefined ? { idProofNumber: body.idProofNumber ? body.idProofNumber.trim() : null } : {}),
                    ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
                    ...(cleanAlternatePhone !== undefined ? { alternatePhone: cleanAlternatePhone } : {}),
                    email: body.email || null,
                    address: capitalizeWords(body.address) as string,
                    city: capitalizeWords(body.city) || null,
                    district: capitalizeWords(body.district) || null,
                    state: capitalizeWords(body.state) || null,
                    pincode: body.pincode || null,
                    emergencyContactName: capitalizeWords(body.emergencyContactName) || null,
                    ...(cleanEmergencyPhone !== undefined ? { emergencyContactPhone: cleanEmergencyPhone } : {}),
                    emergencyContactRelation: capitalizeWords(body.emergencyContactRelation) || null,
                },
            });

            // Update medical history
            if (body.medicalHistory) {
                const existingHistory = await tx.patientMedicalHistory.findFirst({
                    where: { patientId },
                });

                if (existingHistory) {
                    await tx.patientMedicalHistory.update({
                        where: { id: existingHistory.id },
                        data: {
                            preExistingDiseases: body.medicalHistory.preExistingDiseases || null,
                            chronicConditions: body.medicalHistory.chronicConditions || null,
                            pastSurgeries: body.medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: body.medicalHistory.familyMedicalHistory || null,
                        },
                    });
                } else {
                    await tx.patientMedicalHistory.create({
                        data: {
                            patientId,
                            preExistingDiseases: body.medicalHistory.preExistingDiseases || null,
                            chronicConditions: body.medicalHistory.chronicConditions || null,
                            pastSurgeries: body.medicalHistory.pastSurgeries || null,
                            familyMedicalHistory: body.medicalHistory.familyMedicalHistory || null,
                        },
                    });
                }
            }

            // Handle medications
            const incomingMeds = body.medications || body.regularMedications;
            if (incomingMeds !== undefined && Array.isArray(incomingMeds)) {
                // Delete removed medications
                const existingMedIds = incomingMeds
                    .filter((m: any) => m.id)
                    .map((m: any) => m.id);

                await tx.patientRegularMedication.deleteMany({
                    where: {
                        patientId,
                        id: { notIn: existingMedIds },
                    },
                });

                // Update or create medications
                for (const medication of incomingMeds) {
                    if (medication.id) {
                        await tx.patientRegularMedication.update({
                            where: { id: medication.id },
                            data: {
                                medicationName: medication.medicationName,
                                dosage: medication.dosage || null,
                                frequency: medication.frequency || null,
                                reason: medication.reason || medication.prescribedFor || null,
                                startDate: medication.startDate ? new Date(medication.startDate) : null,
                                isActive: medication.isActive ?? true,
                            },
                        });
                    } else if (medication.medicationName) {
                        await tx.patientRegularMedication.create({
                            data: {
                                patientId,
                                medicationName: medication.medicationName,
                                dosage: medication.dosage || null,
                                frequency: medication.frequency || null,
                                reason: medication.reason || medication.prescribedFor || null,
                                startDate: medication.startDate ? new Date(medication.startDate) : null,
                                isActive: medication.isActive ?? true,
                            },
                        });
                    }
                }
            }

            // Handle allergies
            if (body.allergies !== undefined && Array.isArray(body.allergies)) {
                // Delete removed allergies
                const existingAllergyIds = body.allergies
                    .filter((a: any) => a.id)
                    .map((a: any) => a.id);

                await tx.patientAllergy.deleteMany({
                    where: {
                        patientId,
                        id: { notIn: existingAllergyIds },
                    },
                });

                // Update or create allergies
                for (const allergy of body.allergies) {
                    const allergen = (allergy.allergenName || allergy.allergyName)?.trim();
                    if (!allergen) continue;

                    if (allergy.id) {
                        await tx.patientAllergy.update({
                            where: { id: allergy.id },
                            data: {
                                allergyType: allergy.allergyType || 'Other',
                                allergenName: allergen,
                                severity: allergy.severity || null,
                                reaction: allergy.reaction || null,
                            },
                        });
                    } else {
                        await tx.patientAllergy.create({
                            data: {
                                patientId,
                                allergyType: allergy.allergyType || 'Other',
                                allergenName: allergen,
                                severity: allergy.severity || null,
                                reaction: allergy.reaction || null,
                            },
                        });
                    }
                }
            }

            // Fetch updated patient with all relations
            return await tx.patient.findUnique({
                where: { id: patientId },
                include: {
                    medicalHistory: true,
                    regularMedications: true,
                    allergies: true,
                },
            });
        });

        // Automatically sync updated patient info to Billing Ledger
        if (result) {
            await syncPatientToBillingLedger(result);
        }

        return NextResponse.json({
            success: true,
            data: result,
            message: 'Patient updated successfully',
        });
    } catch (error) {
        console.error('Error updating patient:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update patient' },
            { status: 500 }
        );
    }
}

async function _hms_DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const patientId = params.id;

        // Delete in transaction to handle related records
        await prisma.$transaction(async (tx) => {
            // Delete related records first
            await tx.patientMedicalHistory.deleteMany({
                where: { patientId },
            });
            await tx.patientRegularMedication.deleteMany({
                where: { patientId },
            });
            await tx.patientAllergy.deleteMany({
                where: { patientId },
            });

            // Delete patient
            await tx.patient.delete({
                where: { id: patientId },
            });
        });

        return NextResponse.json({
            success: true,
            message: 'Patient deleted successfully',
        });
    } catch (error) {
        console.error('Error deleting patient:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete patient' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
