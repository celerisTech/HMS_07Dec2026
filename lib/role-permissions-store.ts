import fs from 'fs';
import path from 'path';
import { DEFAULT_ROLE_PERMISSIONS, PermissionMatrix } from '@/lib/permissions';

const DATA_DIR = path.join(process.cwd(), 'data');
const ROLE_PERMS_FILE = path.join(DATA_DIR, 'role_permissions.json');

let cachedRolePermissions: Record<string, PermissionMatrix> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 30000; // 30s in-memory cache

export function getStoredRolePermissions(): Record<string, PermissionMatrix> {
    const now = Date.now();
    if (cachedRolePermissions && now - cacheTimestamp < CACHE_TTL_MS) {
        return cachedRolePermissions;
    }

    try {
        if (!fs.existsSync(ROLE_PERMS_FILE)) {
            // Initialize with default permissions
            const initial = { ...DEFAULT_ROLE_PERMISSIONS };
            saveAllRolePermissionsToFile(initial);
            cachedRolePermissions = initial;
            cacheTimestamp = now;
            return initial;
        }

        const raw = fs.readFileSync(ROLE_PERMS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (typeof parsed === 'object' && parsed !== null) {
            // Merge defaults for any missing roles or modules
            const merged: Record<string, PermissionMatrix> = { ...DEFAULT_ROLE_PERMISSIONS, ...parsed };
            cachedRolePermissions = merged;
            cacheTimestamp = now;
            return merged;
        }
    } catch (err) {
        console.error('Error reading role permissions file:', err);
    }

    cachedRolePermissions = { ...DEFAULT_ROLE_PERMISSIONS };
    cacheTimestamp = now;
    return cachedRolePermissions;
}

export function getPermissionsForRole(roleKey: string): PermissionMatrix {
    const all = getStoredRolePermissions();
    if (all[roleKey]) {
        return all[roleKey];
    }
    // Fallback aliases
    const upper = roleKey.toUpperCase();
    if (all[upper]) return all[upper];
    if (upper === 'RECEPTIONIST' && all['FRONT_DESK']) return all['FRONT_DESK'];
    if (all['EMPLOYEE']) return all['EMPLOYEE'];
    return DEFAULT_ROLE_PERMISSIONS['FRONT_DESK'] || {};
}

export function saveRolePermissions(roleKey: string, matrix: PermissionMatrix): boolean {
    try {
        const all = getStoredRolePermissions();
        all[roleKey] = matrix;
        // Also sync aliases if relevant
        if (roleKey === 'FRONT_DESK') all['RECEPTIONIST'] = matrix;
        if (roleKey === 'RECEPTIONIST') all['FRONT_DESK'] = matrix;
        if (roleKey === 'CASHIER') {
            all['BILLING_CLERK'] = matrix;
            all['ACCOUNTANT'] = matrix;
        }

        const success = saveAllRolePermissionsToFile(all);
        if (success) {
            cachedRolePermissions = all;
            cacheTimestamp = Date.now();
        }
        return success;
    } catch (err) {
        console.error('Error saving role permissions for ' + roleKey, err);
        return false;
    }
}

export async function saveRolePermissionsAsync(roleKey: string, matrix: PermissionMatrix): Promise<boolean> {
    try {
        const all = { ...getStoredRolePermissions() };
        all[roleKey] = matrix;
        if (roleKey === 'FRONT_DESK') all['RECEPTIONIST'] = matrix;
        if (roleKey === 'RECEPTIONIST') all['FRONT_DESK'] = matrix;
        if (roleKey === 'CASHIER') {
            all['BILLING_CLERK'] = matrix;
            all['ACCOUNTANT'] = matrix;
        }

        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        await fs.promises.writeFile(ROLE_PERMS_FILE, JSON.stringify(all, null, 2), 'utf-8');
        cachedRolePermissions = all;
        cacheTimestamp = Date.now();
        return true;
    } catch (err) {
        console.error('Error saving role permissions async for ' + roleKey, err);
        return false;
    }
}

function saveAllRolePermissionsToFile(data: Record<string, PermissionMatrix>): boolean {
    try {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(ROLE_PERMS_FILE, JSON.stringify(data, null, 2), 'utf-8');
        return true;
    } catch (err) {
        console.error('Error writing role permissions file:', err);
        return false;
    }
}
