import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { status } = body;

        // Check if bed exists
        const existingBed = await prisma.bed.findUnique({
            where: { id: params.id },
            include: {
                room: true
            }
        });

        if (!existingBed) {
            return NextResponse.json({ error: 'Bed not found' }, { status: 404 });
        }

        // Check if bed has active admission by looking up room/bed numbers
        if (status === 'AVAILABLE' && existingBed.status === 'OCCUPIED') {
            const activeAdmission = await prisma.admission.findFirst({
                where: {
                    roomNumber: existingBed.room.roomNumber,
                    bedNumber: existingBed.bedNumber,
                    status: 'admitted'
                }
            });

            if (activeAdmission) {
                return NextResponse.json(
                    { error: 'Cannot change status: bed has active admission' },
                    { status: 400 }
                );
            }
        }

        const bed = await prisma.bed.update({
            where: { id: params.id },
            data: { status },
            include: {
                room: {
                    include: {
                        ward: true
                    }
                }
            }
        });
        return NextResponse.json(bed);
    } catch (error) {
        console.error('Error updating bed status:', error);
        return NextResponse.json({ error: 'Failed to update bed status' }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const bed = await prisma.bed.findUnique({
            where: { id: params.id },
            include: {
                room: true
            }
        });

        if (!bed) {
            return NextResponse.json({ error: 'Bed not found' }, { status: 404 });
        }

        // Check if bed has any admission history
        const admissionHistory = await prisma.admission.findFirst({
            where: {
                roomNumber: bed.room.roomNumber,
                bedNumber: bed.bedNumber
            }
        });

        if (admissionHistory) {
            return NextResponse.json(
                { error: 'Cannot delete bed with admission history' },
                { status: 400 }
            );
        }

        await prisma.bed.delete({
            where: { id: params.id }
        });
        return NextResponse.json({ message: 'Bed deleted successfully' });
    } catch (error) {
        console.error('Error deleting bed:', error);
        return NextResponse.json({ error: 'Failed to delete bed' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
