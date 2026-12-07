import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { updateFollowUpSchema } from '@/lib/validations/followup';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const followUp = await prisma.patientFollowUp.findUnique({
            where: { id: params.id },
            include: {
                patient: true,
                opVisit: true
            }
        });

        if (!followUp) {
            return NextResponse.json({ success: false, error: 'Follow-up not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: followUp });
    } catch (error: any) {
        console.error('[Follow-Up API ID GET] Error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch follow-up' }, { status: 500 });
    }
}

async function _hms_PATCH(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const validatedData = updateFollowUpSchema.parse(body);

        const updateData: any = {
            status: validatedData.status,
            notes: validatedData.notes,
            updatedAt: new Date(),
        };

        if (validatedData.rescheduledDate) {
            updateData.rescheduledDate = new Date(validatedData.rescheduledDate);
            updateData.rescheduledReason = validatedData.rescheduledReason;
        }

        const updatedFollowUp = await prisma.patientFollowUp.update({
            where: { id: params.id },
            data: updateData
        });

        return NextResponse.json({ success: true, data: updatedFollowUp });
    } catch (error: any) {
        console.error('[Follow-Up API ID PATCH] Error:', error);
        if (error.name === 'ZodError') {
            return NextResponse.json({ success: false, error: 'Validation failed', details: error.errors }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to update follow-up' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
