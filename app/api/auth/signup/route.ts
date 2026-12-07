import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { signupUserSchema } from '@/lib/validations/user';

export const dynamic = 'force-dynamic';

export const POST = withAuth(async (req: NextRequest) => {
    try {
        const caller = (req as AuthenticatedRequest).user;
        if (!caller || caller.role !== 'ADMIN') {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Only administrators can create users.' },
                { status: 403 }
            );
        }

        const rawBody = await req.json();
        const parseResult = signupUserSchema.safeParse(rawBody);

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

        const { username, password, email, role } = parseResult.data;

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

        // Check if email already exists (if provided)
        if (email) {
            const existingEmail = await prisma.user.findUnique({
                where: { email }
            });

            if (existingEmail) {
                return NextResponse.json(
                    { success: false, error: 'Email already registered' },
                    { status: 409 }
                );
            }
        }

        // Hash password with bcrypt cost 12
        const hashedPassword = await bcrypt.hash(password, 12);
        const userRole = role || 'EMPLOYEE';

        const newUser = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                email: email || null,
                role: userRole,
                isActive: true
            },
            select: {
                id: true,
                username: true,
                email: true,
                role: true,
                createdAt: true
            }
        });

        return NextResponse.json({
            success: true,
            message: 'User created successfully',
            user: newUser
        }, { status: 201 });
    } catch (error: any) {
        console.error('Signup error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create user: ' + (error?.message || 'Server error') },
            { status: 500 }
        );
    }
}, ['ADMIN']);
