import { NextRequest, NextResponse } from 'next/server';
import { getSession, SessionUser } from '@/lib/session';
import { enforceRateLimit } from '@/lib/rate-limiter';
import { hasModulePermission } from '@/lib/permissions';
import { getPermissionsForRole } from '@/lib/role-permissions-store';
import { writeAudit } from '@/lib/services/audit.service';
import { invalidateCacheForApiPath } from '@/lib/services/server-cache.service';

export type AllowedAccess = string[] | '*';

export interface RateLimitConfig {
    max: number;
    windowMs: number;
    keyPrefix?: string;
}

export type AuthenticatedRequest = NextRequest & {
    user?: SessionUser;
};

// URL route prefixes mapped to AppPermissionModule IDs
const ROUTE_MODULE_MAP: [string, string[]][] = [
    ['/billing/investigations', ['investigation_billing']],
    ['/billing/op', ['op_registration', 'billing_invoices']],
    ['/billing/ip', ['billing_invoices', 'ip_management']],
    ['/cashier', ['cashier_counter', 'billing_invoices']],
    ['/op/visits', ['op_registration', 'op_management']],
    ['/op/triage', ['op_nurse_triage']],
    ['/ip/admissions', ['ip_management']],
    ['/ip/admission-orders', ['ip_management']],
    ['/patients', ['patient_master']],
    ['/diagnostics', ['diagnostic_labs']],
    ['/wards', ['ward_management']],
    ['/admin/assets', ['asset_management']],
    ['/quality', ['quality_incidents']],
    ['/infection-control', ['infection_control']],
    ['/surgery-packages', ['medical_packages']],
    ['/reconciliation', ['daily_reconciliation']],
];

function checkDynamicPermission(session: SessionUser, req: any): boolean {
    if (!req) return false;
    const method = typeof req.method === 'string' ? req.method.toUpperCase() : 'GET';
    const action: 'view' | 'create' | 'edit' | 'delete' =
        method === 'GET' ? 'view' :
        method === 'POST' ? 'create' :
        method === 'DELETE' ? 'delete' : 'edit';

    const url = (req.nextUrl?.pathname || req.url || '').toLowerCase();

    for (const [prefix, modules] of ROUTE_MODULE_MAP) {
        if (url.includes(prefix)) {
            for (const modId of modules) {
                if (hasModulePermission(session, modId, action)) {
                    return true;
                }
                const roleKey = session.privilege || session.role;
                if (roleKey) {
                    const roleMatrix = getPermissionsForRole(roleKey);
                    if (roleMatrix?.[modId]?.[action]) {
                        return true;
                    }
                }
            }
        }
    }
    return false;
}

/**
 * withAuth — wraps an API route handler with authentication and role/privilege authorization.
 *
 * Rules:
 * - Rejects unauthenticated requests with 401 Unauthorized.
 * - Rejects unauthorized requests with 403 Forbidden.
 * - ADMIN role always passes authorization checks.
 * - Matches against either session.role, session.privilege, or dynamic module permission matrix.
 * - Optionally enforces rate limiting per user/IP.
 *
 * Usage:
 *   export const POST = withAuth(async (req) => { ... }, ['ADMIN']);
 *   export const GET  = withAuth(async (req) => { ... }, '*'); // any authenticated user
 */
function resolveAuditEntity(pathname: string): string {
    const clean = pathname.replace(/^\/api\//, '').split('?')[0];
    const parts = clean.split('/').filter(Boolean);
    if (parts.length === 0) return 'SYSTEM';
    // Skip dynamic UUID/ID segments when naming the entity
    const nonIdParts = parts.filter(p => !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(p) && !/^c[a-z0-9]{20,}$/i.test(p));
    return (nonIdParts.slice(0, 2).join('_') || parts[0]).toUpperCase();
}

export function withAuth(
    handler: (req: any, ctx?: any) => Promise<any> | any,
    allowedRolesOrPrivileges: AllowedAccess = '*',
    rateLimit?: RateLimitConfig
) {
    return async (req: any, ctx?: any): Promise<any> => {
        const session = await getSession();

        if (!session) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized — please log in.' },
                { status: 401 }
            );
        }

        if (allowedRolesOrPrivileges !== '*') {
            const isAdmin = session.role === 'ADMIN';
            const matchesRole = session.role && allowedRolesOrPrivileges.includes(session.role as any);
            const matchesPrivilege = session.privilege && allowedRolesOrPrivileges.includes(session.privilege as any);
            const matchesDynamic = checkDynamicPermission(session, req);

            if (!isAdmin && !matchesRole && !matchesPrivilege && !matchesDynamic) {
                return NextResponse.json(
                    {
                        success: false,
                        error: `Forbidden — your role (${session.privilege ?? session.role}) cannot access this resource.`,
                    },
                    { status: 403 }
                );
            }
        }

        const method = typeof req?.method === 'string' ? req.method.toUpperCase() : 'GET';
        const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

        // Apply rate limiting if requested or default write limit (180 requests/min)
        if (req && typeof req.method === 'string') {
            const limitConfig = rateLimit || (isWrite ? { max: 180, windowMs: 60 * 1000, keyPrefix: 'api_write' } : undefined);
            
            if (limitConfig) {
                const userKey = session.id || session.username || 'unknown';
                const rateLimitResponse = enforceRateLimit(req as NextRequest, userKey, limitConfig);
                if (rateLimitResponse) {
                    return rateLimitResponse;
                }
            }
        }

        // Attach user to request for handlers that want to access it without calling getSession() again
        if (req && typeof req === 'object') {
            (req as AuthenticatedRequest).user = session;
        }

        // Safely snapshot JSON body before handler consumes it, for automatic module audit logging
        let auditBody: any = null;
        const pathname = String(req?.nextUrl?.pathname || req?.url || '');
        const shouldAutoAudit = isWrite && !pathname.startsWith('/api/auth/');
        if (shouldAutoAudit && typeof req?.clone === 'function') {
            const ct = String(req?.headers?.get?.('content-type') || '');
            if (ct.includes('application/json')) {
                auditBody = await req.clone().json().catch(() => null);
            }
        }

        const response = await handler(req, ctx);

        if (isWrite && (!response || typeof response.status !== 'number' || response.status < 400)) {
            invalidateCacheForApiPath(pathname);
        }

        if (shouldAutoAudit && (!response || typeof response.status !== 'number' || response.status < 400)) {
            const action = method === 'POST' ? 'CREATE' : method === 'DELETE' ? 'DELETE' : 'UPDATE';
            const entity = resolveAuditEntity(pathname);
            const entityId = ctx?.params?.id || auditBody?.id || auditBody?.admissionId || auditBody?.patientId || null;
            const ip = req?.headers?.get?.('x-forwarded-for') || req?.headers?.get?.('x-real-ip') || null;
            writeAudit({
                userId: session.id,
                username: session.username,
                role: String(session.privilege || session.role || ''),
                action,
                entity,
                entityId: entityId ? String(entityId) : null,
                after: auditBody && typeof auditBody === 'object'
                    ? { path: pathname, ...auditBody }
                    : { path: pathname },
                ip,
            });
        }

        return response;
    };
}
