import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DayOfWeek } from 'prisma-client-custom';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        // Verify employee exists and is a doctor
        const employee = await prisma.employee.findUnique({
            where: { id },
        });

        if (!employee) {
            return NextResponse.json(
                { success: false, error: 'Employee not found' },
                { status: 404 }
            );
        }

        if (employee.employeeType !== 'DOCTOR') {
            return NextResponse.json(
                { success: false, error: 'Availability can only be set for doctors' },
                { status: 400 }
            );
        }

        const availability = await prisma.doctorAvailability.findMany({
            where: { doctorId: id },
            orderBy: {
                dayOfWeek: 'asc',
            },
        });

        return NextResponse.json({
            success: true,
            data: availability,
        });
    } catch (error: any) {
        console.error('Error fetching doctor availability:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch doctor availability',
            },
            { status: 500 }
        );
    }
}

async function _hms_POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    // Wrap everything in try-catch to ensure we always return JSON
    try {
        console.log('[Availability API] ===== POST HANDLER CALLED =====');
        console.log('[Availability API] Params received:', JSON.stringify(params));

        // Validate params
        if (!params || !params.id) {
            console.error('[Availability API] Missing params or id');
            return NextResponse.json(
                { success: false, error: 'Employee ID is required' },
                { status: 400 }
            );
        }

        const { id } = params;
        console.log('[Availability API] Employee ID:', id);

        // Parse request body
        let body;
        try {
            body = await request.json();
        } catch (parseError: any) {
            console.error('[Availability API] JSON parse error:', parseError);
            return NextResponse.json(
                { success: false, error: 'Invalid request body format' },
                { status: 400 }
            );
        }

        const { availability } = body;
        console.log('[Availability API] Received availability:', availability?.length || 0, 'items');

        // Validate availability data
        if (!availability) {
            return NextResponse.json(
                { success: false, error: 'Availability data is required' },
                { status: 400 }
            );
        }

        if (!Array.isArray(availability)) {
            return NextResponse.json(
                { success: false, error: 'Availability must be an array' },
                { status: 400 }
            );
        }

        // Verify employee exists and is a doctor
        console.log('[Availability API] Checking employee...');
        const employee = await prisma.employee.findUnique({
            where: { id },
        });

        if (!employee) {
            console.error('[Availability API] Employee not found:', id);
            return NextResponse.json(
                { success: false, error: 'Employee not found' },
                { status: 404 }
            );
        }

        if (employee.employeeType !== 'DOCTOR') {
            console.error('[Availability API] Not a doctor:', employee.employeeType);
            return NextResponse.json(
                { success: false, error: 'Availability can only be set for doctors' },
                { status: 400 }
            );
        }

        // Handle empty array
        if (availability.length === 0) {
            console.log('[Availability API] Empty array, clearing availability');
            await prisma.doctorAvailability.deleteMany({
                where: { doctorId: id },
            });
            return NextResponse.json({
                success: true,
                data: [],
                message: 'Doctor availability cleared successfully',
            });
        }

        // Validate each entry
        const validDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
        for (let i = 0; i < availability.length; i++) {
            const avail = availability[i];

            if (!avail.dayOfWeek || !avail.startTime || !avail.endTime) {
                return NextResponse.json(
                    { success: false, error: `Entry ${i + 1}: Missing required fields` },
                    { status: 400 }
                );
            }

            if (!validDays.includes(avail.dayOfWeek)) {
                return NextResponse.json(
                    { success: false, error: `Entry ${i + 1}: Invalid dayOfWeek` },
                    { status: 400 }
                );
            }

            const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
            if (!timeRegex.test(avail.startTime) || !timeRegex.test(avail.endTime)) {
                return NextResponse.json(
                    { success: false, error: `Entry ${i + 1}: Invalid time format` },
                    { status: 400 }
                );
            }

            const [startHour, startMin] = avail.startTime.split(':').map(Number);
            const [endHour, endMin] = avail.endTime.split(':').map(Number);
            const startMinutes = startHour * 60 + startMin;
            const endMinutes = endHour * 60 + endMin;

            if (endMinutes <= startMinutes) {
                return NextResponse.json(
                    { success: false, error: `Entry ${i + 1}: End time must be after start time` },
                    { status: 400 }
                );
            }
        }

        console.log('[Availability API] Validation passed, deleting old records...');
        // Replace all availability records in a single batch transaction (eliminates 7x sequential WAN commits)
        const recordsData = availability.map((avail: any) => ({
            doctorId: id,
            dayOfWeek: avail.dayOfWeek as DayOfWeek,
            startTime: avail.startTime,
            endTime: avail.endTime,
            maxTokens: Number(avail.maxTokens) || 30,
            isAvailable: avail.isAvailable !== undefined ? Boolean(avail.isAvailable) : true,
        }));

        await prisma.$transaction([
            prisma.doctorAvailability.deleteMany({ where: { doctorId: id } }),
            prisma.doctorAvailability.createMany({ data: recordsData }),
        ]);

        const createdRecords = await prisma.doctorAvailability.findMany({
            where: { doctorId: id },
        });

        return NextResponse.json({
            success: true,
            data: createdRecords,
            message: 'Doctor availability updated successfully',
        });
    } catch (error: any) {
        // Always return JSON, never HTML
        console.error('[Availability API] ERROR:', error);
        console.error('[Availability API] Error type:', error?.constructor?.name);
        console.error('[Availability API] Error message:', error?.message);
        console.error('[Availability API] Error code:', error?.code);
        console.error('[Availability API] Error stack:', error?.stack);

        // Handle specific Prisma errors
        if (error?.code === 'P2002') {
            return NextResponse.json(
                { success: false, error: 'Duplicate day of week for this doctor' },
                { status: 400 }
            );
        }

        // Return JSON error response
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to update doctor availability',
                ...(process.env.NODE_ENV === 'development' && {
                    details: error?.stack,
                    code: error?.code
                }),
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, '*');
