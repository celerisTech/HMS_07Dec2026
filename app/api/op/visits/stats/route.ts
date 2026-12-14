import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDateParts, getHospitalDayRange, parseHospitalDate } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date') || '';
        const forceFresh = searchParams.get('fresh') === 'true';

        const hospitalTz = await getServerHospitalTimezone();
        const { start: dayStart, end: dayEnd } = getHospitalDayRange(dateParam || new Date(), hospitalTz);
        const parts = getHospitalDateParts(dayStart, hospitalTz);
        const dateKey = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;

        const payload = await serverCache.getOrSet(
            `op:stats:${hospitalTz}:${dateKey}`,
            async () => {
                // Weekly stats (current week in Hospital Timezone)
                const refUtc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
                const dow = refUtc.getUTCDay();
                const weekStartUtc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - dow));
                const weekStartStr = `${weekStartUtc.getUTCFullYear()}-${String(weekStartUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(weekStartUtc.getUTCDate()).padStart(2, '0')}`;
                const weekStart = parseHospitalDate(weekStartStr, hospitalTz)!;
                const weekEnd = new Date(weekStart.getTime() + 7 * 86400000 - 1);

                // Monthly stats (current month in Hospital Timezone)
                const monthStartStr = `${parts.year}-${String(parts.month).padStart(2, '0')}-01`;
                const monthStart = parseHospitalDate(monthStartStr, hospitalTz)!;
                const nextMonthUtc = new Date(Date.UTC(parts.year, parts.month, 1));
                const nextMonthStr = `${nextMonthUtc.getUTCFullYear()}-${String(nextMonthUtc.getUTCMonth() + 1).padStart(2, '0')}-01`;
                const nextMonthStart = parseHospitalDate(nextMonthStr, hospitalTz)!;
                const monthEnd = new Date(nextMonthStart.getTime() - 1);

                // Base filter excluding cancelled and visits still awaiting cashier payment
                const activeFilter = {
                    status: { not: 'CANCELLED' as any },
                    NOT: {
                        currentStation: 'BILLING',
                        status: 'REGISTERED' as any,
                    },
                };

                // Use SQL groupBy for station/status counts instead of fetching all rows into JS memory
                const [dailyCount, weeklyCount, monthlyCount, groupedStatus] = await Promise.all([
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
                    prisma.oPVisit.groupBy({
                        by: ['currentStation', 'status'],
                        where: {
                            visitDate: { gte: dayStart, lte: dayEnd },
                            ...activeFilter,
                        },
                        _count: { id: true },
                    }),
                ]);

                const statusBreakdown: Record<string, number> = {
                    REGISTRATION: 0,
                    BILLING: 0,
                    CONSULTATION: 0,
                    INVESTIGATION: 0,
                    COMPLETED: 0,
                };

                groupedStatus.forEach((row) => {
                    let station = row.currentStation || 'REGISTRATION';
                    if (station === 'TRIAGE') station = 'REGISTRATION';
                    if (station === 'TREATMENT') station = 'CONSULTATION';

                    if (row.status === 'COMPLETED') {
                        station = 'COMPLETED';
                    } else if (station === 'COMPLETED' || station === 'DISCHARGE') {
                        station = 'CONSULTATION';
                    }

                    if (statusBreakdown[station] !== undefined) {
                        statusBreakdown[station] += row._count.id;
                    }
                });

                return {
                    success: true,
                    data: {
                        daily: dailyCount,
                        weekly: weeklyCount,
                        monthly: monthlyCount,
                        statusBreakdown,
                        date: dateKey,
                    },
                };
            },
            { freshTtlMs: 15_000, staleTtlMs: 120_000, forceFresh }
        );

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
