import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_POST(
    request: Request,
    { params }: { params: { id: string; medId: string } }
) {
    try {
        const body = await request.json();
        const { administeredBy, status, notes } = body;

        const administration = await prisma.iPMedicationAdministration.create({
            data: {
                medicationId: params.medId,
                administeredBy: administeredBy || 'Nurse',
                status: status || 'GIVEN',
                notes: notes,
                administeredAt: new Date()
            }
        });

        return NextResponse.json(administration);
    } catch (error) {
        console.error('Error recording administration:', error);
        return NextResponse.json({ error: 'Failed to record administration' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
