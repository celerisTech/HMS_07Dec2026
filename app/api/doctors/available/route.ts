import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { DayOfWeek } from 'prisma-client-custom';

// Map day names to DayOfWeek enum
const dayNameToEnum: Record<string, DayOfWeek> = {
    'Monday': 'MONDAY',
    'Tuesday': 'TUESDAY',
    'Wednesday': 'WEDNESDAY',
    'Thursday': 'THURSDAY',
    'Friday': 'FRIDAY',
    'Saturday': 'SATURDAY',
    'Sunday': 'SUNDAY',
};

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const dateParam = searchParams.get('date');

        // Use provided date or default to today
        // Parse date string properly to avoid timezone issues
        let selectedDate: Date;
        if (dateParam) {
            // Parse YYYY-MM-DD format and create date at local midnight
            const [year, month, day] = dateParam.split('-').map(Number);
            selectedDate = new Date(year, month - 1, day);
        } else {
            selectedDate = new Date();
        }

        // Ensure we're working with local date (not UTC)
        const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
        const dayOfWeek = dayNameToEnum[dayName];

        if (!dayOfWeek) {
            return NextResponse.json(
                { success: false, error: 'Invalid date' },
                { status: 400 }
            );
        }

        // Get all active doctors
        const doctors = await prisma.employee.findMany({
            where: {
                employeeType: 'DOCTOR',
                employmentStatus: 'ACTIVE',
            },
            include: {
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

        // Debug logging
        console.log('Selected date:', selectedDate);
        console.log('Day name:', dayName);
        console.log('Day of week enum:', dayOfWeek);
        console.log('Total active doctors:', doctors.length);
        console.log('Doctors with availability for this day:', doctors.filter(d => d.availability.length > 0).length);

        // If no doctors exist at all, return helpful message
        if (doctors.length === 0) {
            return NextResponse.json({
                success: true,
                data: [],
                date: selectedDate.toISOString().split('T')[0],
                dayOfWeek: dayOfWeek,
                message: 'No active doctors found in the system. Please register doctors first.',
            });
        }

        // Filter doctors who have availability for the selected day
        // and calculate available tokens
        const availableDoctors = await Promise.all(
            doctors
                .filter(doctor => doctor.availability.length > 0)
                .map(async (doctor) => {
                    const availability = doctor.availability[0];

                    // Count existing visits for this doctor on this date
                    const dateStart = new Date(selectedDate);
                    dateStart.setHours(0, 0, 0, 0);
                    const dateEnd = new Date(selectedDate);
                    dateEnd.setHours(23, 59, 59, 999);

                    // Count existing OP visits for this doctor on this date
                    // Use raw query if Prisma client model not available
                    let existingVisits = 0;
                    try {
                        // Try using Prisma client first
                        if (prisma.oPVisit) {
                            existingVisits = await prisma.oPVisit.count({
                                where: {
                                    doctorId: doctor.id,
                                    visitDate: {
                                        gte: dateStart,
                                        lte: dateEnd,
                                    },
                                    status: {
                                        not: 'CANCELLED',
                                    },
                                },
                            });
                        } else {
                            // Fallback: use raw query
                            const result = await prisma.$queryRaw<Array<{ count: bigint }>>`
                                SELECT COUNT(*) as count
                                FROM op_visits
                                WHERE doctorId = ${doctor.id}
                                AND visitDate >= ${dateStart}
                                AND visitDate <= ${dateEnd}
                                AND status != 'CANCELLED'
                            `;
                            existingVisits = Number(result[0]?.count || 0);
                        }
                    } catch (countError: any) {
                        console.error('Error counting visits:', countError);
                        // If count fails, assume 0 visits
                        existingVisits = 0;
                    }

                    const availableTokens = Math.max(0, availability.maxTokens - existingVisits);

                    return {
                        id: doctor.id,
                        employeeCode: doctor.employeeCode,
                        firstName: doctor.firstName,
                        lastName: doctor.lastName,
                        specialization: doctor.specialization,
                        phone: doctor.phone,
                        email: doctor.email,
                        availability: {
                            startTime: availability.startTime,
                            endTime: availability.endTime,
                            maxTokens: availability.maxTokens,
                            availableTokens: availableTokens,
                            isAvailable: availableTokens > 0,
                        },
                    };
                })
        );

        return NextResponse.json({
            success: true,
            data: availableDoctors,
            date: selectedDate.toISOString().split('T')[0],
            dayOfWeek: dayOfWeek,
        });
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
