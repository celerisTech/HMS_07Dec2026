import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { parseHospitalDate, getHospitalWeekday } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const doctorId = searchParams.get('doctorId');
        const date = searchParams.get('date');

        if (!doctorId || !date) {
            return NextResponse.json(
                { success: false, error: 'Doctor ID and date are required' },
                { status: 400 }
            );
        }

        const hospitalTz = await getServerHospitalTimezone();
        const visitDate = parseHospitalDate(date, hospitalTz) || parseHospitalDate(new Date(), hospitalTz)!;
        const dayOfWeek = getHospitalWeekday(visitDate, hospitalTz) as any;

        // Check doctor availability for this day
        const availability = await prisma.doctorAvailability.findUnique({
            where: {
                doctorId_dayOfWeek: {
                    doctorId,
                    dayOfWeek,
                },
            },
        });

        if (!availability || !availability.isAvailable) {
            return NextResponse.json(
                { success: false, error: 'Doctor is not available on this day' },
                { status: 400 }
            );
        }

        // Get the last token number for this doctor on this date
        const dateEnd = new Date(visitDate.getTime() + 86400000);
        
        let lastVisit: any = null;
        let registeredCount = 0;
        
        try {
            // Try using Prisma client first
            if (prisma.oPVisit) {
                lastVisit = await prisma.oPVisit.findFirst({
                    where: {
                        doctorId,
                        visitDate: {
                            gte: visitDate,
                            lt: dateEnd,
                        },
                    },
                    orderBy: {
                        tokenNumber: 'desc',
                    },
                    select: {
                        tokenNumber: true,
                    },
                });

                registeredCount = await prisma.oPVisit.count({
                    where: {
                        doctorId,
                        visitDate: {
                            gte: visitDate,
                            lt: dateEnd,
                        },
                        status: {
                            not: 'CANCELLED',
                        },
                    },
                });
            } else {
                // Fallback: use raw queries
                const lastVisitResult = await prisma.$queryRaw<Array<{ tokenNumber: number }>>`
                    SELECT tokenNumber
                    FROM op_visits
                    WHERE doctorId = ${doctorId}
                    AND visitDate >= ${visitDate}
                    AND visitDate < ${dateEnd}
                    ORDER BY tokenNumber DESC
                    LIMIT 1
                `;
                lastVisit = lastVisitResult[0] || null;

                const countResult = await prisma.$queryRaw<Array<{ count: bigint }>>`
                    SELECT COUNT(*) as count
                    FROM op_visits
                    WHERE doctorId = ${doctorId}
                    AND visitDate >= ${visitDate}
                    AND visitDate < ${dateEnd}
                    AND status != 'CANCELLED'
                `;
                registeredCount = Number(countResult[0]?.count || 0);
            }
        } catch (queryError: any) {
            console.error('Error querying OP visits:', queryError);
            // Use raw query as fallback
            try {
                const lastVisitResult = await prisma.$queryRaw<Array<{ tokenNumber: number }>>`
                    SELECT tokenNumber
                    FROM op_visits
                    WHERE doctorId = ${doctorId}
                    AND visitDate >= ${visitDate}
                    AND visitDate < ${dateEnd}
                    ORDER BY tokenNumber DESC
                    LIMIT 1
                `;
                lastVisit = lastVisitResult[0] || null;

                const countResult = await prisma.$queryRaw<Array<{ count: bigint }>>`
                    SELECT COUNT(*) as count
                    FROM op_visits
                    WHERE doctorId = ${doctorId}
                    AND visitDate >= ${visitDate}
                    AND visitDate < ${dateEnd}
                    AND status != 'CANCELLED'
                `;
                registeredCount = Number(countResult[0]?.count || 0);
            } catch (rawError: any) {
                console.error('Error with raw query:', rawError);
                return NextResponse.json(
                    { success: false, error: 'Failed to query visit data' },
                    { status: 500 }
                );
            }
        }

        const nextToken = lastVisit ? lastVisit.tokenNumber + 1 : 1;

        // Check if max tokens reached
        if (nextToken > availability.maxTokens) {
            return NextResponse.json(
                {
                    success: false,
                    error: `Maximum tokens (${availability.maxTokens}) reached for this day`,
                    maxTokens: availability.maxTokens,
                    currentToken: lastVisit?.tokenNumber || 0,
                },
                { status: 400 }
            );
        }

        return NextResponse.json({
            success: true,
            data: {
                nextToken,
                maxTokens: availability.maxTokens,
                availableTokens: availability.maxTokens - registeredCount,
                registeredCount,
                startTime: availability.startTime,
                endTime: availability.endTime,
            },
        });
    } catch (error: any) {
        console.error('Error getting next token:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to get next token',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
