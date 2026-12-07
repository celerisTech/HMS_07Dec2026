import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Lightweight health/warmup endpoint
// Called on dashboard load to pre-establish the Prisma DB connection
// so the first real module API call doesn't pay the cold-start cost
export async function GET() {
    try {
        await prisma.$queryRaw`SELECT 1`;
        return NextResponse.json({ ok: true });
    } catch {
        return NextResponse.json({ ok: false }, { status: 500 });
    }
}
