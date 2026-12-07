import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { ROLE_GROUPS, mergeRoleGroups, CustomRole } from '@/lib/permissions';

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE_PATH = path.join(DATA_DIR, 'custom_roles.json');

function getCustomRolesFromFile(): CustomRole[] {
    try {
        if (!fs.existsSync(FILE_PATH)) {
            return [];
        }
        const raw = fs.readFileSync(FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.error('Error reading custom roles file:', err);
        return [];
    }
}

function saveCustomRolesToFile(roles: CustomRole[]): boolean {
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(FILE_PATH, JSON.stringify(roles, null, 2), 'utf-8');
        return true;
    } catch (err) {
        console.error('Error writing custom roles file:', err);
        return false;
    }
}

// GET: returns custom roles, merged role groups, and all available categories
async function _hms_GET() {
    try {
        const customRoles = getCustomRolesFromFile();
        const roleGroups = mergeRoleGroups(customRoles);
        const categories = Array.from(new Set(roleGroups.map(g => g.category)));

        return NextResponse.json({
            success: true,
            customRoles,
            roleGroups,
            categories,
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || 'Failed to fetch roles' },
            { status: 500 }
        );
    }
}

// POST: Add a new custom role with category and subcategory
async function _hms_POST(request: Request) {
    try {
        const body = await request.json();
        const { category, label, value, baseRole = 'EMPLOYEE', copyPermissionsFrom } = body;

        if (!category || !category.trim()) {
            return NextResponse.json(
                { error: 'Category is required' },
                { status: 400 }
            );
        }

        if (!label || !label.trim()) {
            return NextResponse.json(
                { error: 'Role name is required' },
                { status: 400 }
            );
        }

        // Generate clean system key if not provided
        let safeValue = (value && value.trim())
            ? value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_')
            : label.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

        if (!safeValue) {
            safeValue = `ROLE_${Date.now()}`;
        }

        const existingRoles = getCustomRolesFromFile();

        // Check if value already exists
        const existsInCustom = existingRoles.some(r => r.value === safeValue);
        const existsInBase = ROLE_GROUPS.some(g => g.options.some(o => o.value === safeValue));

        if (existsInCustom || existsInBase) {
            // Append short unique suffix if conflict
            safeValue = `${safeValue}_${Math.floor(100 + Math.random() * 900)}`;
        }

        const newRole: CustomRole = {
            category: category.trim(),
            label: label.trim(),
            value: safeValue,
            baseRole: ['ADMIN', 'DOCTOR', 'CASHIER', 'EMPLOYEE'].includes(baseRole) ? baseRole : 'EMPLOYEE',
            copyPermissionsFrom: copyPermissionsFrom || undefined,
            isCustom: true,
        };

        const updated = [...existingRoles, newRole];
        saveCustomRolesToFile(updated);

        const mergedGroups = mergeRoleGroups(updated);
        const categories = Array.from(new Set(mergedGroups.map(g => g.category)));

        return NextResponse.json({
            success: true,
            role: newRole,
            customRoles: updated,
            roleGroups: mergedGroups,
            categories,
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error creating custom role:', error);
        return NextResponse.json(
            { error: error?.message || 'Failed to create role' },
            { status: 500 }
        );
    }
}

// DELETE: Remove a custom role
async function _hms_DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const value = searchParams.get('value');

        if (!value) {
            return NextResponse.json({ error: 'Role value is required' }, { status: 400 });
        }

        const existing = getCustomRolesFromFile();
        const filtered = existing.filter(r => r.value !== value);

        saveCustomRolesToFile(filtered);
        const mergedGroups = mergeRoleGroups(filtered);

        return NextResponse.json({
            success: true,
            customRoles: filtered,
            roleGroups: mergedGroups,
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || 'Failed to delete role' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
