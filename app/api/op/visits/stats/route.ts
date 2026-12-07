import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';

// In-memory cache for OP visit stats (15s TTL)
const opStatsCache = new Map<string, { data: any; expiry: number }>();

function invalidateOpStatsCache() {
    opStatsCache.clear();
}

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date') || '';

        const now = Date.now();
        const cached = opStatsCache.get(dateParam);
        if (cached && cached.expiry > now) {
            return NextResponse.json(cached.data);
        }

        // Parse the selected date
        let selectedDate: Date;
        if (dateParam) {
            const [year, month, day] = dateParam.split('-').map(Number);
            selectedDate = new Date(year, month - 1, day);
        } else {
            selectedDate = new Date();
        }

        // Daily stats (selected date)
        const dayStart = new Date(selectedDate);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(selectedDate);
        dayEnd.setHours(23, 59, 59, 999);

        // Weekly stats (current week)
        const weekStart = new Date(selectedDate);
        weekStart.setDate(selectedDate.getDate() - selectedDate.getDay()); // Start of week (Sunday)
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6); // End of week (Saturday)
        weekEnd.setHours(23, 59, 59, 999);

        // Monthly stats (current month)
        const monthStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
        monthStart.setHours(0, 0, 0, 0);
        const monthEnd = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0);
        monthEnd.setHours(23, 59, 59, 999);

        // Base filter excluding cancelled and visits still awaiting cashier payment
        const activeFilter = {
            status: { not: 'CANCELLED' as any },
            NOT: {
                currentStation: 'BILLING',
                status: 'REGISTERED' as any,
            },
        };

        // Run all 4 queries in parallel over WAN connection
        const [dailyCount, weeklyCount, monthlyCount, visits] = await Promise.all([
            prisma.oPVisit.count({
                where: {
                    visitDate: { gte: dayStart, lte: dayEnd },
                    ...activeFilter,
                },
            }),
            prisma.oPVisit.count({
                where: {
                    visitDate: { gte: weekStart, lte: weekEnd },
                    ...activeFilter,
                },
            }),
            prisma.oPVisit.count({
                where: {
                    visitDate: { gte: monthStart, lte: monthEnd },
                    ...activeFilter,
                },
            }),
            prisma.oPVisit.findMany({
                where: {
                    visitDate: { gte: dayStart, lte: dayEnd },
                    ...activeFilter,
                },
                select: {
                    currentStation: true,
                    status: true,
                },
            }),
        ]);

        const statusBreakdown: Record<string, number> = {
            REGISTRATION: 0,
            BILLING: 0,
            CONSULTATION: 0,
            INVESTIGATION: 0,
            COMPLETED: 0,
        };

        visits.forEach((v: any) => {
            let station = v.currentStation || 'REGISTRATION';

            // Consolidate stations
            if (station === 'TRIAGE') station = 'REGISTRATION';
            if (station === 'TREATMENT') station = 'CONSULTATION';

            // STRICT: Only status 'COMPLETED' patients go to the final stage
            if (v.status === 'COMPLETED') {
                station = 'COMPLETED';
            } else if (station === 'COMPLETED' || station === 'DISCHARGE') {
                // If they are in COMPLETED station but status isn't COMPLETED (unlikely now), 
                // move them back to Consultation for safety so they are visible
                station = 'CONSULTATION';
            }

            if (statusBreakdown[station] !== undefined) {
                statusBreakdown[station]++;
            }
        });

        const payload = {
            success: true,
            data: {
                daily: dailyCount,
                weekly: weeklyCount,
                monthly: monthlyCount,
                statusBreakdown,
                date: selectedDate.toISOString().split('T')[0],
            },
        };

        opStatsCache.set(dateParam, { data: payload, expiry: now + 15000 });

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error fetching visit statistics:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch statistics',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
