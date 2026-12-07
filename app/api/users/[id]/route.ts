import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hash } from 'bcryptjs';
import { invalidateAuthCache } from '@/lib/auth-cache';
import { invalidateUsersCache } from '@/lib/users-cache';
import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { updateUserSchema } from '@/lib/validations/user';
import { writeAudit } from '@/lib/services/audit.service';
import { getClientIp } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';

export const PATCH = withAuth(async (
    request: NextRequest,
    { params }: { params: { id: string } }
) => {
    try {
        const caller = (request as AuthenticatedRequest).user;
        if (!caller || caller.role !== 'ADMIN') {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Admin access required' },
                { status: 403 }
            );
        }

        const rawBody = await request.json();
        const parseResult = updateUserSchema.safeParse(rawBody);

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

        const body = parseResult.data;
        const targetUserId = params.id;

        // Block self role escalation and self-deactivation
        if (caller.id === targetUserId) {
            if (body.role !== undefined && body.role !== caller.role) {
                return NextResponse.json(
                    { success: false, error: 'Forbidden: You cannot change your own role' },
                    { status: 403 }
                );
            }
            if (body.isActive === false) {
                return NextResponse.json(
                    { success: false, error: 'Forbidden: You cannot deactivate your own account' },
                    { status: 403 }
                );
            }
        }

        const updateData: any = {};

        if (body.isActive !== undefined) updateData.isActive = body.isActive;
        if (body.role !== undefined) updateData.role = body.role;
        if (body.privilege !== undefined) updateData.privilege = body.privilege;
        if (body.fullName !== undefined) updateData.fullName = body.fullName;
        if (body.phone !== undefined) updateData.phone = body.phone;
        if (body.email !== undefined) updateData.email = body.email || null;
        if (body.branch !== undefined) updateData.branch = body.branch;
        if (body.permissions !== undefined) {
            updateData.permissions = typeof body.permissions === 'object'
                ? JSON.stringify(body.permissions)
                : body.permissions;
        }
        if (body.username !== undefined && body.username.trim() !== '') {
            updateData.username = body.username.trim();
        }
        if (body.password !== undefined && body.password.trim() !== '') {
            // Bcrypt cost 12
            updateData.password = await hash(body.password.trim(), 12);
        }

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json({ success: true, message: 'No fields to update' });
        }

        const updatedUser = await prisma.user.update({
            where: { id: targetUserId },
            data: updateData,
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
                updatedAt: true,
            }
        });

        // Also sync basic profile fields to employee if linked
        try {
            const empUpdate: any = {};
            if (body.fullName) {
                const parts = body.fullName.trim().split(' ');
                empUpdate.firstName = parts[0];
                empUpdate.lastName = parts.slice(1).join(' ') || 'Staff';
            }
            if (body.phone !== undefined) empUpdate.phone = body.phone;
            if (body.email !== undefined) empUpdate.email = body.email;
            if (body.privilege || body.role) empUpdate.employeeType = (body.privilege || body.role) as any;

            if (Object.keys(empUpdate).length > 0) {
                await prisma.employee.updateMany({
                    where: { id: targetUserId },
                    data: empUpdate,
                });
            }
        } catch (_) {
            // Non-fatal if employee record doesn't exist
        }

        invalidateAuthCache(targetUserId);
        invalidateUsersCache();

        writeAudit({
            userId: caller.id,
            username: caller.username,
            role: caller.role,
            action: 'USER_UPDATE',
            entity: 'USER',
            entityId: targetUserId,
            after: {
                role: body.role,
                privilege: body.privilege,
                isActive: body.isActive,
                email: body.email,
                fullName: body.fullName,
            },
            ip: getClientIp(request),
        });

        return NextResponse.json({ success: true, data: updatedUser });
    } catch (error: any) {
        console.error('Error updating user:', error);
        if (error?.code === 'P2002' || error?.message?.includes('Duplicate entry')) {
            return NextResponse.json({ success: false, error: 'Username or email is already taken' }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
    }
}, ['ADMIN']);

export const DELETE = withAuth(async (
    request: NextRequest,
    { params }: { params: { id: string } }
) => {
    try {
        const caller = (request as AuthenticatedRequest).user;
        if (!caller || caller.role !== 'ADMIN') {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Admin access required' },
                { status: 403 }
            );
        }

        if (caller.id === params.id) {
            return NextResponse.json(
                { success: false, error: 'Forbidden: You cannot delete your own admin account' },
                { status: 403 }
            );
        }

        await prisma.user.delete({
            where: { id: params.id }
        });

        invalidateAuthCache(params.id);
        invalidateUsersCache();

        writeAudit({
            userId: caller.id,
            username: caller.username,
            role: caller.role,
            action: 'USER_DELETE',
            entity: 'USER',
            entityId: params.id,
            ip: getClientIp(request),
        });

        return NextResponse.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete user' }, { status: 500 });
    }
}, ['ADMIN']);
