import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { masterCache } from '@/lib/master-cache';

async function _hms_POST(request: Request) {
    try {
        const body = await request.json();
        const { roomId, bedNumber, status } = body;

        const bed = await prisma.bed.create({
            data: {
                roomId,
                bedNumber,
                status: status || 'AVAILABLE'
            }
        });
        masterCache.invalidate('beds');
        return NextResponse.json(bed);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to create bed' }, { status: 500 });
    }
}

async function _hms_GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('roomId');
    const forceFresh = searchParams.get('fresh') === 'true';

    try {
        const cacheKey = `beds:${roomId || 'all'}`;
        if (!forceFresh) {
            const cached = masterCache.get(cacheKey);
            if (cached) return NextResponse.json(cached);
        }

        const beds = await prisma.bed.findMany({
            where: roomId ? { roomId } : undefined,
            orderBy: {
                bedNumber: 'asc'
            }
        });
        masterCache.set(cacheKey, beds, 30000); // 30s cache
        return NextResponse.json(beds);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch beds' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
