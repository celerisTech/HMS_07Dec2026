import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { parsePaginationParams } from '@/lib/validations/pagination';

export const dynamic = 'force-dynamic';

export const GET = withAuth(
    async (req: NextRequest) => {
        try {
            const caller = (req as AuthenticatedRequest).user;
            if (!caller || caller.role !== 'ADMIN') {
                return NextResponse.json(
                    { success: false, error: 'Forbidden: Admin access required to view audit logs.' },
                    { status: 403 }
                );
            }

            const { searchParams } = new URL(req.url);
            const parsed = parsePaginationParams(searchParams);

            if (!parsed.success) {
                return NextResponse.json(
                    {
                        success: false,
                        error: 'Invalid pagination query parameters',
                        details: parsed.error.flatten().fieldErrors,
                    },
                    { status: 400 }
                );
            }

            const { page, limit } = parsed.data;
            const offset = (page - 1) * limit;
            const entity = searchParams.get('entity') || undefined;
            const action = searchParams.get('action') || undefined;
            const userId = searchParams.get('userId') || undefined;

            // Safe query on audit_logs table
            try {
                let whereConditions: string[] = [];
                let params: any[] = [];

                if (entity) {
                    whereConditions.push('entity = ?');
                    params.push(entity);
                }
                if (action) {
                    whereConditions.push('action = ?');
                    params.push(action);
                }
                if (userId) {
                    whereConditions.push('userId = ?');
                    params.push(userId);
                }

                const whereSql = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

                // Get total count
                const countResult: any = await prisma.$queryRawUnsafe(
                    `SELECT COUNT(*) as total FROM audit_logs ${whereSql}`,
                    ...params
                );
                const total = Number(countResult[0]?.total || 0);

                // Fetch paginated records
                const rows: any = await prisma.$queryRawUnsafe(
                    `SELECT id, userId, username, role, action, entity, entityId, before, after, ip, createdAt 
                     FROM audit_logs 
                     ${whereSql} 
                     ORDER BY createdAt DESC 
                     LIMIT ? OFFSET ?`,
                    ...params,
                    limit,
                    offset
                );

                return NextResponse.json({
                    success: true,
                    data: rows,
                    pagination: {
                        page,
                        limit,
                        total,
                        totalPages: Math.ceil(total / limit),
                    },
                });
            } catch (dbErr: any) {
                if (dbErr?.code === 'ER_NO_SUCH_TABLE' || dbErr?.message?.includes("doesn't exist")) {
                    return NextResponse.json({
                        success: true,
                        data: [],
                        pagination: { page, limit, total: 0, totalPages: 0 },
                        message: 'Audit log table not yet initialized. Please apply migration 20261124_create_audit_logs.sql.',
                    });
                }
                throw dbErr;
            }
        } catch (error: any) {
            console.error('[AdminAuditLogs] Error fetching audit logs:', error);
            return NextResponse.json(
                { success: false, error: 'Failed to retrieve audit logs.' },
                { status: 500 }
            );
        }
    },
    ['ADMIN']
);
