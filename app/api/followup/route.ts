import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { createFollowUpSchema } from '@/lib/validations/followup';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const user = (request as AuthenticatedRequest).user;
        if (!user) {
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
            const hospitalTz = await getServerHospitalTimezone();
            const { start: startOfDay, end: endOfDay } = getHospitalDayRange(dateString, hospitalTz);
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
        const user = (request as AuthenticatedRequest).user;
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const validatedData = createFollowUpSchema.parse(body);

        const followUpData: any = {
            ...validatedData,
            scheduledDate: new Date(validatedData.scheduledDate),
        };

        if (user.id && user.id !== 'admin-bypass-id') {
            followUpData.createdById = user.id;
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
