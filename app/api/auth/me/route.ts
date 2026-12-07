import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { getCachedAuth, setCachedAuth } from '@/lib/auth-cache';

export const dynamic = 'force-dynamic';

async function _hms_GET() {
    try {
        const session = await getSession();

        if (!session) {
            return NextResponse.json(
                { success: false, error: 'Not authenticated' },
                { status: 401 }
            );
        }

        const cached = getCachedAuth(session.id);
        if (cached) {
            return NextResponse.json(cached);
        }

        // Fetch fresh user data from DB
        const dbUser = await prisma.user.findUnique({
            where: { id: session.id },
            select: {
                id: true,
                username: true,
                fullName: true,
                role: true,
                privilege: true,
                branch: true,
                permissions: true,
                phone: true,
                email: true,
            }
        });

        const activeUser = dbUser || session;

        // If doctor, also check if employee record exists for doctor details
        let doctorInfo = null;
        if (activeUser.role === 'DOCTOR' || activeUser.privilege === 'DOCTOR' || activeUser.privilege === 'CONSULTANT') {
            const employee = await prisma.employee.findFirst({
                where: {
                    OR: [
                        { email: (activeUser as any).email || undefined },
                        { phone: (activeUser as any).phone || undefined },
                        { firstName: { contains: activeUser.username } },
                    ]
                },
                select: {
                    firstName: true,
                    lastName: true,
                    specialization: true,
                    qualification: true
                }
            });
            if (employee) {
                doctorInfo = employee;
            }
        }

        const payload = {
            success: true,
            user: {
                id: activeUser.id,
                username: activeUser.username,
                fullName: activeUser.fullName,
                role: activeUser.role,
                privilege: activeUser.privilege,
                branch: activeUser.branch,
                permissions: activeUser.permissions,
                doctorInfo: doctorInfo,
            },
        };

        setCachedAuth(session.id, payload);

        return NextResponse.json(payload);
    } catch (error) {
        console.error('Error fetching current user:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch user' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
