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
        let selectedDate: Date;
        if (dateParam) {
            const [year, month, day] = dateParam.split('-').map(Number);
            selectedDate = new Date(year, month - 1, day);
        } else {
            selectedDate = new Date();
        }

        const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
        const dayOfWeek = dayNameToEnum[dayName];

        if (!dayOfWeek) {
            return NextResponse.json(
                { success: false, error: 'Invalid date' },
                { status: 400 }
            );
        }

        // Lean select (excludes photoUrl LongText)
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
                phone: true,
                email: true,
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

        if (doctors.length === 0) {
            return NextResponse.json({
                success: true,
                data: [],
                date: selectedDate.toISOString().split('T')[0],
                dayOfWeek: dayOfWeek,
                message: 'No active doctors found in the system. Please register doctors first.',
            });
        }

        const doctorsWithAvail = doctors.filter(doctor => doctor.availability.length > 0);
        const doctorIds = doctorsWithAvail.map(d => d.id);

        // Single batch groupBy query across all available doctors (eliminates N+1 count loop)
        const dateStart = new Date(selectedDate);
        dateStart.setHours(0, 0, 0, 0);
        const dateEnd = new Date(selectedDate);
        dateEnd.setHours(23, 59, 59, 999);

        const visitCountMap = new Map<string, number>();
        if (doctorIds.length > 0) {
            try {
                const grouped = await prisma.oPVisit.groupBy({
                    by: ['doctorId'],
                    where: {
                        doctorId: { in: doctorIds },
                        visitDate: {
                            gte: dateStart,
                            lte: dateEnd,
                        },
                        status: {
                            not: 'CANCELLED',
                        },
                    },
                    _count: { id: true },
                });
                for (const g of grouped) {
                    visitCountMap.set(g.doctorId, g._count.id);
                }
            } catch (countError: any) {
                console.error('Error grouping visits:', countError);
            }
        }

        const availableDoctors = doctorsWithAvail.map((doctor) => {
            const availability = doctor.availability[0];
            const existingVisits = visitCountMap.get(doctor.id) || 0;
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
        });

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
