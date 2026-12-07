import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { createFollowUpSchema } from '@/lib/validations/followup';

async function _hms_GET(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const patientId = searchParams.get('patientId');
        const dateString = searchParams.get('date');
        const status = searchParams.get('status');
        const limitParam = parseInt(searchParams.get('limit') || '50', 10);
        const limit = Math.min(Math.max(limitParam, 1), 200);

        let where: any = {};
        if (patientId) where.patientId = patientId;
        if (status) where.status = status;
        if (dateString) {
            const date = new Date(dateString);
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            where.scheduledDate = {
                gte: startOfDay,
                lte: endOfDay
            };
        }

        const followUps = await prisma.patientFollowUp.findMany({
            where,
            include: {
                patient: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        patientId: true,
                        phone: true,
                    }
                }
            },
            take: limit,
            orderBy: { scheduledDate: 'asc' }
        });

        return NextResponse.json({ success: true, data: followUps });
    } catch (error: any) {
        console.error('[Follow-Up API GET] Error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch follow-ups' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const validatedData = createFollowUpSchema.parse(body);

        const followUpData: any = {
            ...validatedData,
            scheduledDate: new Date(validatedData.scheduledDate),
        };

        if (session.id && session.id !== 'admin-bypass-id') {
            followUpData.createdById = session.id;
        }

        const followUp = await prisma.patientFollowUp.create({
            data: followUpData,
            include: {
                patient: true
            }
        });

        return NextResponse.json({ success: true, data: followUp });
    } catch (error: any) {
        console.error('[Follow-Up API POST] Error:', error);
        if (error.name === 'ZodError') {
            return NextResponse.json({ success: false, error: 'Validation failed', details: error.errors }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to create follow-up' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
