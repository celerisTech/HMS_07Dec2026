import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_POST(request: Request) {
    try {
        const body = await request.json();
        const { wardId, roomNumber, roomType, status } = body;

        const room = await prisma.room.create({
            data: {
                wardId,
                roomNumber,
                roomType,
                status
            }
        });
        return NextResponse.json(room);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
    }
}

async function _hms_GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const wardId = searchParams.get('wardId');

    try {
        const rooms = await prisma.room.findMany({
            where: wardId ? { wardId } : undefined,
            include: {
                beds: true
            },
            orderBy: {
                roomNumber: 'asc'
            }
        });
        return NextResponse.json(rooms);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch rooms' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
