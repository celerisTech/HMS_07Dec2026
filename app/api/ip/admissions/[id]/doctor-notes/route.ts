import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getDoctorNotes(params.id);
            if (cached) return NextResponse.json(cached);
        }


        const notes = await prisma.doctorNote.findMany({
            where: { admissionId: params.id },
            include: {
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        specialization: true
                    }
                }
            },
            orderBy: [
                { dayNumber: 'asc' },
                { roundDate: 'asc' }
            ]
        });

        ipServerCache.setDoctorNotes(params.id, notes);

        return NextResponse.json(notes);
    } catch (error) {
        console.error('Error fetching doctor notes:', error);
        return NextResponse.json({ error: 'Failed to fetch doctor notes' }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const {
            dayNumber,
            roundDate,
            roundTime,
            roundType,
            notes,
            assessment,
            plan,
            doctorId,
            doctorName
        } = body;

        if (!notes || !notes.trim()) {
            return NextResponse.json({ error: 'Clinical notes are required' }, { status: 400 });
        }

        // Auto-calculate day number if not provided
        let computedDayNumber = Number(dayNumber) || 1;
        if (!dayNumber) {
            const admission = await prisma.admission.findUnique({
                where: { id: params.id },
                select: { admissionDate: true }
            });
            if (admission?.admissionDate) {
                const targetDate = roundDate ? new Date(roundDate).getTime() : Date.now();
                const admDate = new Date(admission.admissionDate).getTime();
                computedDayNumber = Math.max(1, Math.ceil((targetDate - admDate) / (1000 * 60 * 60 * 24)));
            }
        }

        const doctorNote = await prisma.doctorNote.create({
            data: {
                admissionId: params.id,
                dayNumber: computedDayNumber,
                roundDate: roundDate ? new Date(roundDate) : new Date(),
                roundTime: roundTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                roundType: roundType || 'DAILY_ROUND',
                notes: notes.trim(),
                assessment: assessment ? assessment.trim() : null,
                plan: plan ? plan.trim() : null,
                doctorId: doctorId || null,
                doctorName: doctorName || null
            },
            include: {
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        specialization: true
                    }
                }
            }
        });

        ipServerCache.invalidateDoctorNotes(params.id);
        ipServerCache.invalidateAdmissionDetails(params.id);

        return NextResponse.json(doctorNote);
    } catch (error) {
        console.error('Error creating doctor note:', error);
        return NextResponse.json({ error: 'Failed to create doctor note' }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const { searchParams } = new URL(request.url);
        const noteId = searchParams.get('noteId');

        if (!noteId) {
            return NextResponse.json({ error: 'Note ID is required' }, { status: 400 });
        }

        await prisma.doctorNote.delete({
            where: {
                id: noteId,
                admissionId: params.id
            }
        });

        ipServerCache.invalidateDoctorNotes(params.id);
        ipServerCache.invalidateAdmissionDetails(params.id);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting doctor note:', error);
        return NextResponse.json({ error: 'Failed to delete doctor note' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
