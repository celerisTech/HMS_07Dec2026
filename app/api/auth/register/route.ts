import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { registerUserSchema } from '@/lib/validations/user';
import { writeAudit } from '@/lib/services/audit.service';
import { getClientIp } from '@/lib/rate-limiter';
import { getUsersCache, setUsersCache, invalidateUsersCache } from '@/lib/users-cache';

export const dynamic = 'force-dynamic';

export const POST = withAuth(async (req: NextRequest) => {
    try {
        const caller = (req as AuthenticatedRequest).user;
        if (!caller || caller.role !== 'ADMIN') {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Only administrators can register new users.' },
                { status: 403 }
            );
        }

        const rawBody = await req.json();
        const parseResult = registerUserSchema.safeParse(rawBody);

        if (!parseResult.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Validation failed',
                    details: parseResult.error.flatten().fieldErrors
                },
                { status: 400 }
            );
        }

        const { username, password, role, email, privilege, fullName, phone, branch, permissions } = parseResult.data;

        // Check if username already exists
        const existingUser = await prisma.user.findUnique({
            where: { username }
        });

        if (existingUser) {
            return NextResponse.json(
                { success: false, error: 'Username already exists' },
                { status: 409 }
            );
        }

        // Check if email already exists
        if (email) {
            const existingEmail = await prisma.user.findUnique({
                where: { email }
            });

            if (existingEmail) {
                return NextResponse.json(
                    { success: false, error: 'Email already exists' },
                    { status: 409 }
                );
            }
        }

        // Hash password with bcrypt cost 12
        const hashedPassword = await hash(password, 12);

        // Create user
        let user: any;
        try {
            user = await prisma.user.create({
                data: {
                    username,
                    fullName: fullName || null,
                    phone: phone || null,
                    email: email || null,
                    password: hashedPassword,
                    role,
                    privilege: (privilege as any) || role,
                    branch: branch || 'All Branches (Unrestricted)',
                    permissions: typeof permissions === 'object' ? JSON.stringify(permissions) : (permissions || null),
                    isActive: true,
                },
                select: {
                    id: true,
                    username: true,
                    fullName: true,
                    phone: true,
                    email: true,
                    role: true,
                    privilege: true,
                    branch: true,
                    permissions: true,
                    isActive: true,
                    createdAt: true,
                }
            });
        } catch {
            // Fallback for custom roles not in Prisma's static enum
            const crypto = require('crypto');
            const userId = crypto.randomUUID();
            const permStr = typeof permissions === 'object' ? JSON.stringify(permissions) : (permissions || null);
            await prisma.$executeRawUnsafe(
                `INSERT INTO users (id, username, fullName, phone, email, password, role, privilege, branch, permissions, isActive, createdAt, updatedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())`,
                userId, username, fullName || null, phone || null, email || null, hashedPassword,
                role, privilege || role, branch || 'All Branches (Unrestricted)', permStr
            );
            user = {
                id: userId,
                username,
                fullName: fullName || null,
                phone: phone || null,
                email: email || null,
                role,
                privilege: privilege || role,
                branch: branch || 'All Branches (Unrestricted)',
                permissions: permStr,
                isActive: true,
                createdAt: new Date(),
            };
        }

        writeAudit({
            userId: caller.id,
            username: caller.username,
            role: caller.role,
            action: 'USER_CREATE',
            entity: 'USER',
            entityId: user.id,
            after: {
                username: user.username,
                role: user.role,
                privilege: user.privilege,
                email: user.email,
                fullName: user.fullName,
            },
            ip: getClientIp(req),
        });

        invalidateUsersCache();

        return NextResponse.json({
            success: true,
            message: 'User registered successfully',
            user,
        }, { status: 201 });
    } catch (error: any) {
        console.error('Registration error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to register user: ' + (error?.message || 'Server error') },
            { status: 500 }
        );
    }
}, ['ADMIN']);

export const GET = withAuth(async () => {
    try {
        const cached = getUsersCache();
        if (cached) {
            return NextResponse.json(cached);
        }

        let users: any = [];
        try {
            users = await prisma.$queryRawUnsafe(`
                SELECT 
                    id, username, fullName, phone, email, role, 
                    privilege, branch, permissions, isActive, 
                    plainPassword,
                    createdAt, updatedAt
                FROM users 
                ORDER BY createdAt DESC
            `);
        } catch (rawErr) {
            users = await prisma.user.findMany({
                select: {
                    id: true,
                    username: true,
                    fullName: true,
                    phone: true,
                    email: true,
                    role: true,
                    privilege: true,
                    branch: true,
                    permissions: true,
                    isActive: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: {
                    createdAt: 'desc'
                }
            });
        }

        const formatted = (users || []).map((u: any) => ({
            ...u,
            isActive: Boolean(u.isActive)
        }));

        setUsersCache(formatted);

        return NextResponse.json(formatted);
    } catch (error: any) {
        console.error('Error fetching users:', error);
        return NextResponse.json(
            { error: error?.message || 'Failed to fetch users' },
            { status: 500 }
        );
    }
}, ['ADMIN']);
