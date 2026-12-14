import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { DayOfWeek } from 'prisma-client-custom';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalWeekday } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateStr = searchParams.get('date');
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!dateStr) {
            return NextResponse.json(
                { success: false, error: 'Date parameter is required' },
                { status: 400 }
            );
        }

        const payload = await serverCache.getOrSet(
            `doctors:available:${dateStr}`,
            async () => {
                const hospitalTz = await getServerHospitalTimezone();
                const { start: startOfDay, nextDay: endOfDay } = getHospitalDayRange(dateStr, hospitalTz);
                const dayOfWeek = getHospitalWeekday(startOfDay, hospitalTz) as DayOfWeek;

                // 1. Get all active doctors with lean select (excludes photoUrl LongText)
                const doctors = await prisma.employee.findMany({
                    where: {
                        employeeType: 'DOCTOR',
                        employmentStatus: 'ACTIVE',
                    },
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                        consultationFee: true,
                        availability: {
                            where: {
                                dayOfWeek: dayOfWeek,
                                isAvailable: true,
                            },
                        },
                    },
                    orderBy: {
                        firstName: 'asc',
                    },
                });

                const availableDoctors = doctors.filter(doc => doc.availability.length > 0);

                // 2. Batch fetch all visits for today across all available doctors in ONE query
                const doctorIds = availableDoctors.map(doc => doc.id);
                const todayVisits = doctorIds.length > 0
                    ? await prisma.oPVisit.findMany({
                        where: {
                            doctorId: { in: doctorIds },
                            visitDate: {
                                gte: startOfDay,
                                lt: endOfDay,
                            },
                        },
                        select: {
                            doctorId: true,
                            tokenNumber: true,
                            status: true,
                        },
                    })
                    : [];

                const statsByDoctor = new Map<string, { bookedCount: number; maxToken: number }>();
                for (const visit of todayVisits) {
                    if (!visit.doctorId) continue;
                    const current = statsByDoctor.get(visit.doctorId) || { bookedCount: 0, maxToken: 0 };
                    if (visit.status !== 'CANCELLED') {
                        current.bookedCount += 1;
                    }
                    if (visit.tokenNumber > current.maxToken) {
                        current.maxToken = visit.tokenNumber;
                    }
                    statsByDoctor.set(visit.doctorId, current);
                }

                const formattedDoctors = availableDoctors.map((doc) => {
                    const range = doc.availability[0];
                    const stats = statsByDoctor.get(doc.id) || { bookedCount: 0, maxToken: 0 };
                    const bookedTokens = stats.bookedCount;
                    const nextToken = stats.maxToken > 0 ? stats.maxToken + 1 : 1;
                    const availableTokens = Math.max(0, range.maxTokens - bookedTokens);

                    return {
                        id: doc.id,
                        employeeCode: doc.employeeCode,
                        firstName: doc.firstName,
                        lastName: doc.lastName,
                        specialization: doc.specialization,
                        consultationFee: doc.consultationFee ? Number(doc.consultationFee) : null,
                        availability: {
                            startTime: range.startTime,
                            endTime: range.endTime,
                            maxTokens: range.maxTokens,
                            bookedTokens: bookedTokens,
                            nextToken: nextToken,
                            availableTokens: availableTokens,
                            isAvailable: availableTokens > 0,
                        }
                    };
                });

                return {
                    success: true,
                    data: formattedDoctors,
                };
            },
            { freshTtlMs: 15_000, staleTtlMs: 60_000, forceFresh }
        );

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error fetching available doctors:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch available doctors',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
