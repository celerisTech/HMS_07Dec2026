import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export interface AuditLogPayload {
    userId?: string | null;
    username?: string | null;
    role?: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    before?: any;
    after?: any;
    ip?: string | null;
}

// Sensitive fields that MUST NEVER be persisted in audit trails
const SENSITIVE_KEYS = new Set([
    'password',
    'pass',
    'secret',
    'token',
    'accesstoken',
    'refreshtoken',
    'sessionsecret',
    'apikey',
    'otp',
    'hash',
    'authkey',
    'privatekey',
]);

/**
 * Recursively sanitizes objects to remove credentials, secrets, and hashes.
 */
function sanitizeAuditPayload(data: any): any {
    if (!data || typeof data !== 'object') {
        return data;
    }

    if (Array.isArray(data)) {
        return data.map(item => sanitizeAuditPayload(item));
    }

    const cleaned: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
        const lowerKey = key.toLowerCase();
        if (SENSITIVE_KEYS.has(lowerKey) || lowerKey.includes('password') || lowerKey.includes('secret') || lowerKey.includes('token')) {
            cleaned[key] = '[REDACTED]';
        } else if (val && typeof val === 'object') {
            cleaned[key] = sanitizeAuditPayload(val);
        } else {
            cleaned[key] = val;
        }
    }
    return cleaned;
}

let auditTableReady = false;

async function ensureAuditLogsTable(): Promise<void> {
    if (auditTableReady) return;
    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`audit_logs\` (
            \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
            \`userId\` VARCHAR(191) NULL,
            \`username\` VARCHAR(191) NULL,
            \`role\` VARCHAR(191) NULL,
            \`action\` VARCHAR(191) NOT NULL,
            \`entity\` VARCHAR(191) NOT NULL,
            \`entityId\` VARCHAR(191) NULL,
            \`before\` JSON NULL,
            \`after\` JSON NULL,
            \`ip\` VARCHAR(191) NULL,
            \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            INDEX \`audit_logs_entity_idx\` (\`entity\`),
            INDEX \`audit_logs_createdAt_idx\` (\`createdAt\`),
            INDEX \`audit_logs_userId_idx\` (\`userId\`)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    `);
    auditTableReady = true;
}

/**
 * Non-blocking audit logger.
 * Dispatches asynchronously without blocking the API request lifecycle.
 */
export function writeAudit(payload: AuditLogPayload): void {
    // Schedule on next event loop tick so it NEVER adds latency to the HTTP response
    setImmediate(async () => {
        try {
            await ensureAuditLogsTable();
            const id = crypto.randomUUID();
            const sanitizedBefore = payload.before ? JSON.stringify(sanitizeAuditPayload(payload.before)) : null;
            const sanitizedAfter = payload.after ? JSON.stringify(sanitizeAuditPayload(payload.after)) : null;

            // Safe raw SQL insert — guarantees compatibility regardless of Prisma Client compilation state
            await prisma.$executeRawUnsafe(
                `INSERT INTO audit_logs (\`id\`, \`userId\`, \`username\`, \`role\`, \`action\`, \`entity\`, \`entityId\`, \`before\`, \`after\`, \`ip\`, \`createdAt\`)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(3))`,
                id,
                payload.userId || null,
                payload.username || null,
                payload.role || null,
                payload.action,
                payload.entity,
                payload.entityId || null,
                sanitizedBefore,
                sanitizedAfter,
                payload.ip || null
            );
        } catch (err: any) {
            // If the table doesn't exist yet on production, log non-fatal warning
            if (err?.code === 'ER_NO_SUCH_TABLE' || err?.message?.includes("doesn't exist")) {
                console.warn('[AuditLog] Table `audit_logs` does not exist yet. Please run migration 20261124_create_audit_logs.sql.');
            } else {
                console.error('[AuditLog] Error recording audit trail:', err?.message || err);
            }
        }
    });
}
