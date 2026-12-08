import { NextRequest, NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { getStoredRolePermissions, saveRolePermissionsAsync } from '@/lib/role-permissions-store';
import { prisma } from '@/lib/prisma';
import { invalidateAuthCache } from '@/lib/auth-cache';
import { invalidateUsersCache } from '@/lib/users-cache';

export const dynamic = 'force-dynamic';

async function _hms_GET() {
    try {
        const permissions = getStoredRolePermissions();
        return NextResponse.json({
            success: true,
            permissions,
        });
    } catch (error: any) {
        console.error('Error fetching role permissions:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to fetch role permissions' },
            { status: 500 }
        );
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const caller = (request as AuthenticatedRequest).user;
        if (!caller || caller.role !== 'ADMIN') {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Admin access required' },
                { status: 403 }
            );
        }

        const body = await request.json();
        const { role, permissions, syncExistingUsers = true } = body;

        if (!role || typeof role !== 'string') {
            return NextResponse.json(
                { success: false, error: 'Role identifier is required' },
                { status: 400 }
            );
        }

        if (!permissions || typeof permissions !== 'object') {
            return NextResponse.json(
                { success: false, error: 'Permissions matrix is required' },
                { status: 400 }
            );
        }

        // Save master role matrix asynchronously without blocking the event loop
        const saved = await saveRolePermissionsAsync(role, permissions);
        if (!saved) {
            return NextResponse.json(
                { success: false, error: 'Failed to save role permissions' },
                { status: 500 }
            );
        }

        // Synchronize all existing staff users holding this role/privilege
        let updatedUserCount = 0;
        if (syncExistingUsers) {
            const permStr = JSON.stringify(permissions);
            const aliasRole = role === 'FRONT_DESK' ? 'RECEPTIONIST' : (role === 'RECEPTIONIST' ? 'FRONT_DESK' : role);

            try {
                const result = await prisma.$executeRawUnsafe(
                    `UPDATE users SET permissions = ? WHERE privilege = ? OR privilege = ? OR role = ?`,
                    permStr, role, aliasRole, role
                );
                updatedUserCount = typeof result === 'number' ? result : 0;
            } catch (syncErr) {
                console.warn('Could not sync permissions to existing users:', syncErr);
            }
        }

        // Invalidate auth session caches so staff immediately receive updated permissions
        invalidateAuthCache();
        invalidateUsersCache();

        return NextResponse.json({
            success: true,
            message: `Permissions for role '${role}' saved successfully. ${updatedUserCount} existing user(s) updated.`,
            updatedUserCount,
        });
    } catch (error: any) {
        console.error('Error updating role permissions:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to update role permissions' },
            { status: 500 }
        );
    }
}

export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
