import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { opticalPrescriptionSchema } from '@/lib/validations/eye-exam';

async function _hms_GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const visitId = searchParams.get('visitId');

        if (!visitId) {
            return NextResponse.json({ success: false, error: 'visitId is required' }, { status: 400 });
        }

        const opticalRx = await prisma.opticalPrescription.findUnique({
            where: { opVisitId: visitId },
            include: { issuedBy: true }
        });

        return NextResponse.json({ success: true, data: opticalRx });
    } catch (error: any) {
        console.error('[Optical Rx API GET] Error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch optical prescription' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const validatedData = opticalPrescriptionSchema.parse(body);

        const opticalRx = await prisma.opticalPrescription.upsert({
            where: { opVisitId: validatedData.opVisitId },
            update: {
                ...validatedData,
                updatedAt: new Date(),
            },
            create: validatedData
        });

        return NextResponse.json({ success: true, data: opticalRx });
    } catch (error: any) {
        console.error('[Optical Rx API POST] Error:', error);
        if (error.name === 'ZodError') {
            return NextResponse.json({ success: false, error: 'Validation failed', details: error.errors }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to save optical prescription' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
