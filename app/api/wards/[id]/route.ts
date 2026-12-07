import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_PUT(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { wardName, wardType, dailyRoomCharge, description } = body;

        const ward = await prisma.ward.update({
            where: { id: params.id },
            data: {
                wardName,
                wardType,
                dailyRoomCharge,
                description
            }
        });
        return NextResponse.json(ward);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to update ward' }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.ward.delete({
            where: { id: params.id }
        });
        return NextResponse.json({ message: 'Ward deleted successfully' });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to delete ward' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
