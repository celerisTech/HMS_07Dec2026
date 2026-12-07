import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { eyeExaminationSchema } from '@/lib/validations/eye-exam';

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
        // Allow partial updates in PATCH
        const validatedData = eyeExaminationSchema.partial().parse(body);

        const updatedExam = await prisma.eyeExamination.update({
            where: { id: params.id },
            data: {
                ...validatedData,
                updatedAt: new Date(),
            }
        });

        return NextResponse.json({ success: true, data: updatedExam });
    } catch (error: any) {
        console.error('[Eye Exam API PATCH] Error:', error);
        if (error.name === 'ZodError') {
            return NextResponse.json({ success: false, error: 'Validation failed', details: error.errors }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to update eye examination' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
