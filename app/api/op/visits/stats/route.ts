import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date') || '';
        const forceFresh = searchParams.get('fresh') === 'true';

        // Parse the selected date
        let selectedDate: Date;
        if (dateParam) {
            const [year, month, day] = dateParam.split('-').map(Number);
            selectedDate = new Date(year, month - 1, day);
        } else {
            selectedDate = new Date();
        }

        const dateKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;

        const payload = await serverCache.getOrSet(
            `op:stats:${dateKey}`,
            async () => {
                // Daily stats (selected date)
                const dayStart = new Date(selectedDate);
                dayStart.setHours(0, 0, 0, 0);
                const dayEnd = new Date(selectedDate);
                dayEnd.setHours(23, 59, 59, 999);

                // Weekly stats (current week)
                const weekStart = new Date(selectedDate);
                weekStart.setDate(selectedDate.getDate() - selectedDate.getDay());
                weekStart.setHours(0, 0, 0, 0);
                const weekEnd = new Date(weekStart);
                weekEnd.setDate(weekStart.getDate() + 6);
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
