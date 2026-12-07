import { cookies } from 'next/headers';
import { getIronSession, IronSession, SessionOptions } from 'iron-session';
import { prisma } from '@/lib/prisma';
import { compare, hash } from 'bcryptjs';
import { EmployeeType } from 'prisma-client-custom';

export interface SessionUser {
    id: string;
    username: string;
    role: 'DOCTOR' | 'EMPLOYEE' | 'ADMIN' | 'CASHIER';
    privilege: EmployeeType | null;
    fullName?: string | null;
    branch?: string | null;
    permissions?: string | null;
}

export interface SessionData {
    user?: SessionUser;
    lastActivity?: number; // epoch ms for 30m idle timeout
    createdAt?: number;    // epoch ms for absolute session age
}

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_MAX_AGE_HOURS = 12;

/**
 * Returns the validated SESSION_SECRET.
 * Throws a fatal error if SESSION_SECRET is missing or less than 32 characters.
 */
export function getSessionSecret(): string {
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.trim().length < 32) {
        throw new Error(
            '[Security] FATAL: SESSION_SECRET is missing or less than 32 characters in length. ' +
            'A high-entropy secret of at least 32 characters must be configured.'
        );
    }
    return secret.trim();
}

/**
 * Computes session lifetime in seconds (default 12 hours, overridable by SESSION_MAX_AGE_HOURS).
 */
export function getMaxAgeSeconds(): number {
    const envHours = parseInt(process.env.SESSION_MAX_AGE_HOURS || '', 10);
    const hours = !isNaN(envHours) && envHours > 0 ? envHours : DEFAULT_MAX_AGE_HOURS;
    return hours * 60 * 60;
}

export function getSessionOptions(): SessionOptions {
    return {
        password: getSessionSecret(),
        cookieName: 'hms_session',
        cookieOptions: {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: getMaxAgeSeconds(),
            path: '/',
        },
    };
}

async function getIronSessionInstance(): Promise<IronSession<SessionData>> {
    const cookieStore = cookies();
    return getIronSession<SessionData>(cookieStore as any, getSessionOptions());
}

export async function createSession(user: SessionUser): Promise<void> {
    const session = await getIronSessionInstance();
    const now = Date.now();
    session.user = user;
    session.createdAt = now;
    session.lastActivity = now;
    await session.save();
}

export async function getSession(): Promise<SessionUser | null> {
    try {
        const session = await getIronSessionInstance();
        if (!session.user) {
            return null;
        }

        const now = Date.now();

        // Enforce 30-minute idle timeout (Finding M3)
        if (session.lastActivity && (now - session.lastActivity > IDLE_TIMEOUT_MS)) {
            const inactiveMinutes = Math.round((now - session.lastActivity) / 60000);
            console.warn(`[Security] Session idle timeout expired for user "${session.user.username}" (${inactiveMinutes}m inactive). Destroying session.`);
            try {
                session.destroy();
            } catch (_) {}
            return null;
        }

        // Rolling idle timer: update lastActivity if more than 60 seconds elapsed since last write
        if (!session.lastActivity || (now - session.lastActivity > 60 * 1000)) {
            session.lastActivity = now;
            try {
                await session.save();
            } catch (_) {
                // If called in a context where response headers are locked (e.g., Server Component render), ignore save error
            }
        }

        return session.user;
    } catch (error) {
        console.error('Session read error:', error);
        return null;
    }
}

export async function deleteSession(): Promise<void> {
    try {
        const session = await getIronSessionInstance();
        session.destroy();
    } catch (error) {
        console.error('Session destroy error:', error);
    }
}

/**
 * Universal User Locator:
 * Finds a User record by Username, Employee Code (e.g. DOC-001, DOC-218),
 * Mobile Number (10 digits), or Email address.
 */
export async function findUserByIdentifier(identifier: string) {
    const raw = (identifier || '').trim();
    if (!raw) return null;

    const lower = raw.toLowerCase();
    const upper = raw.toUpperCase();
    const noDash = lower.replace(/[-_\s]/g, '');
    const cleanDigits = raw.replace(/\D/g, '');
    const last10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : '';

    const userSelect = {
        id: true,
        username: true,
        fullName: true,
        phone: true,
        email: true,
        password: true,
        role: true,
        privilege: true,
        branch: true,
        permissions: true,
        isActive: true,
        failedLoginAttempts: true,
        lockedUntil: true,
    };

    // 1. Direct search on User table (by username, lowercase, no-dash, email, phone)
    let user = await prisma.user.findFirst({
        where: {
            OR: [
                { username: raw },
                { username: lower },
                { username: noDash },
                { email: raw },
                { email: lower },
                { phone: raw },
                ...(last10 ? [
                    { phone: last10 },
                    { phone: `+91${last10}` },
                    { phone: `91${last10}` },
                ] : []),
            ],
        },
        select: userSelect,
    });

    if (user) return user;

    // 2. Search on Employee table (by employeeCode, upper, lower, no-dash, phone, email)
    const employee = await prisma.employee.findFirst({
        where: {
            OR: [
                { employeeCode: raw },
                { employeeCode: upper },
                { employeeCode: lower },
                { employeeCode: noDash },
                { phone: raw },
                { email: raw },
                { email: lower },
                ...(last10 ? [
                    { phone: last10 },
                    { phone: `+91${last10}` },
                    { phone: `91${last10}` },
                ] : []),
            ],
        },
        select: {
            id: true,
            employeeCode: true,
            phone: true,
            email: true,
            firstName: true,
            lastName: true,
            employeeType: true,
        },
    });

    if (employee) {
        // Priority A: Direct 1-to-1 match by shared ID
        user = await prisma.user.findUnique({
            where: { id: employee.id },
            select: userSelect,
        });

        // Priority B: Match by employee code as username
        if (!user) {
            user = await prisma.user.findFirst({
                where: {
                    OR: [
                        { username: employee.employeeCode.toLowerCase() },
                        { username: employee.employeeCode.toLowerCase().replace(/[-_]/g, '') },
                        ...(employee.email ? [{ email: employee.email }] : []),
                    ],
                },
                select: userSelect,
            });
        }

        if (user) {
            // Auto-sync missing fields from Employee to User
            const updates: any = {};
            if (!user.phone && employee.phone) updates.phone = employee.phone;
            if (!user.email && employee.email) updates.email = employee.email;
            if (!user.fullName) updates.fullName = `${employee.firstName} ${employee.lastName}`.trim();
            if (employee.employeeType === 'DOCTOR' && user.role !== 'DOCTOR') {
                updates.role = 'DOCTOR';
                updates.privilege = 'DOCTOR';
            }
            if (Object.keys(updates).length > 0) {
                try {
                    await prisma.user.update({
                        where: { id: user.id },
                        data: updates,
                    });
                    Object.assign(user, updates);
                } catch {
                    // Ignore sync error
                }
            }
            return user;
        }

        // Priority C: Auto-create User account for Employee if not present
        try {
            const defaultHash = await hash('hms123', 10);
            const userRole = employee.employeeType === 'ADMIN' ? 'ADMIN' : (employee.employeeType === 'DOCTOR' ? 'DOCTOR' : (employee.employeeType === 'CASHIER' ? 'CASHIER' : 'EMPLOYEE'));
            const createdUser = await prisma.user.create({
                data: {
                    id: employee.id,
                    username: employee.employeeCode.toLowerCase(),
                    password: defaultHash,
                    fullName: `${employee.firstName} ${employee.lastName}`.trim(),
                    phone: employee.phone,
                    email: employee.email,
                    role: userRole,
                    privilege: employee.employeeType,
                    isActive: true,
                },
                select: userSelect,
            });
            return createdUser;
        } catch (createErr) {
            console.error('Error auto-creating user for employee:', createErr);
        }
    }

    return null;
}

export async function verifyCredentials(
    identifier: string,
    password: string
): Promise<SessionUser | null> {
    const user = await findUserByIdentifier(identifier);

    if (!user || !user.isActive) {
        return null;
    }

    const isValid = await compare(password, user.password);
    if (!isValid) {
        return null;
    }

    return {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role as 'DOCTOR' | 'EMPLOYEE' | 'ADMIN' | 'CASHIER',
        privilege: user.privilege as EmployeeType | null,
        branch: user.branch,
        permissions: user.permissions,
    };
}
