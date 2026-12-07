import { NextRequest, NextResponse } from 'next/server';
import { createSession, verifyCredentials, findUserByIdentifier } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { enforceRateLimit, getClientIp } from '@/lib/rate-limiter';
import { writeAudit } from '@/lib/services/audit.service';

const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// Static cost-12 dummy hash to ensure constant-time response for nonexistent users [M2]
const DUMMY_BCRYPT_HASH = '$2a$12$e8rG.5zUeTjB7jK9m4eWq.bF3u6Z3rK6m4eWq.bF3u6Z3rK6m4eW';

export async function POST(request: NextRequest) {
    try {
        const { username, password } = await request.json();
        const identifier = (username || '').trim();
        const clientIp = getClientIp(request);

        if (!identifier || !password) {
            return NextResponse.json(
                { 
                    error: !identifier 
                        ? 'Please enter your employee code, username or mobile number' 
                        : 'Please enter your password',
                    field: !identifier ? 'username' : 'password'
                },
                { status: 400 }
            );
        }

        // Enforce rate limiting: 5 attempts per 5 minutes per IP & user [H1]
        const rateLimitRes = enforceRateLimit(request, identifier, {
            max: MAX_ATTEMPTS,
            windowMs: 5 * 60 * 1000,
            keyPrefix: 'auth_login'
        });
        if (rateLimitRes) {
            return rateLimitRes;
        }

        // Fetch user to check existence and lockout status by username, employeeCode, phone or email
        const userRecord = await findUserByIdentifier(identifier);

        // Unknown user: perform dummy bcrypt check to equalize timing, return generic error [M2]
        if (!userRecord) {
            await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
            writeAudit({
                username: identifier,
                action: 'LOGIN_FAILURE',
                entity: 'AUTH',
                after: { reason: 'User not found' },
                ip: clientIp,
            });
            return NextResponse.json(
                { 
                    error: 'Invalid credentials. Please check your username and password.',
                    field: 'password'
                },
                { status: 401 }
            );
        }

        if (!userRecord.isActive) {
            writeAudit({
                userId: userRecord.id,
                username: userRecord.username,
                action: 'LOGIN_FAILURE',
                entity: 'AUTH',
                after: { reason: 'Account deactivated' },
                ip: clientIp,
            });
            return NextResponse.json(
                { 
                    error: 'This account has been deactivated. Please contact your administrator.',
                    field: 'username'
                },
                { status: 403 }
            );
        }

        // Check if account is currently locked
        if (userRecord.lockedUntil && userRecord.lockedUntil > new Date()) {
            const minutesLeft = Math.ceil(
                (userRecord.lockedUntil.getTime() - Date.now()) / 60000
            );
            writeAudit({
                userId: userRecord.id,
                username: userRecord.username,
                action: 'LOGIN_FAILURE',
                entity: 'AUTH',
                after: { reason: 'Account locked', minutesLeft },
                ip: clientIp,
            });
            return NextResponse.json(
                {
                    error: `Account temporarily locked due to too many failed attempts. Try again in ${minutesLeft} minute(s).`,
                    field: 'password'
                },
                { status: 429 }
            );
        }

        // Verify credentials
        const user = await verifyCredentials(identifier, password);

        if (!user) {
            // Password was incorrect
            const newAttempts = (userRecord.failedLoginAttempts || 0) + 1;
            await prisma.user.update({
                where: { id: userRecord.id },
                data: {
                    failedLoginAttempts: newAttempts,
                    lockedUntil:
                        newAttempts >= MAX_ATTEMPTS
                            ? new Date(Date.now() + LOCK_DURATION_MS)
                            : null,
                },
            });

            writeAudit({
                userId: userRecord.id,
                username: userRecord.username,
                action: 'LOGIN_FAILURE',
                entity: 'AUTH',
                after: { reason: 'Incorrect credentials', attempts: newAttempts },
                ip: clientIp,
            });

            if (newAttempts >= MAX_ATTEMPTS) {
                return NextResponse.json(
                    {
                        error: `Too many failed attempts. Account locked for 15 minutes.`,
                        field: 'password'
                    },
                    { status: 429 }
                );
            }

            const remaining = MAX_ATTEMPTS - newAttempts;
            return NextResponse.json(
                {
                    error: `Invalid credentials. Please check your username and password. (${remaining} attempt${remaining > 1 ? 's' : ''} remaining before lockout)`,
                    field: 'password'
                },
                { status: 401 }
            );
        }

        // Successful login — reset failed attempts counter
        await prisma.user.update({
            where: { id: userRecord.id },
            data: { failedLoginAttempts: 0, lockedUntil: null },
        });

        await createSession(user);

        // Record non-blocking audit trail for login [H6]
        writeAudit({
            userId: user.id,
            username: user.username,
            role: user.role,
            action: 'LOGIN_SUCCESS',
            entity: 'AUTH',
            ip: clientIp,
        });

        // If doctor, also check if employee record exists for doctor details
        let doctorInfo = null;
        if (user.role === 'DOCTOR' || user.privilege === 'DOCTOR' || user.privilege === 'CONSULTANT') {
            const employee = await prisma.employee.findFirst({
                where: {
                    OR: [
                        { id: user.id },
                        { employeeCode: user.username },
                        ...(userRecord.phone ? [{ phone: userRecord.phone }] : []),
                        ...(userRecord.email ? [{ email: userRecord.email }] : []),
                    ]
                },
                select: {
                    firstName: true,
                    lastName: true,
                    specialization: true,
                    qualification: true,
                    employeeCode: true
                }
            });
            if (employee) {
                doctorInfo = employee;
            }
        }

        return NextResponse.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.fullName,
                role: user.role,
                privilege: user.privilege,
                branch: user.branch,
                permissions: user.permissions,
                doctorInfo: doctorInfo,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        return NextResponse.json(
            { error: 'An unexpected error occurred during login. Please try again.' },
            { status: 500 }
        );
    }
}
