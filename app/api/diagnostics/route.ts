import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCachedDiagnostics, setCachedDiagnostics } from './cache';

export const dynamic = 'force-dynamic';

async function _hms_GET(request: Request) {
    try {
        const user = (request as AuthenticatedRequest).user;
        if (!user || (user.role !== 'ADMIN' && user.role !== 'EMPLOYEE')) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const url = new URL(request.url);
        const forceFresh = url.searchParams.get('fresh') === 'true';

        const cached = getCachedDiagnostics(forceFresh);
        if (cached) {
            return NextResponse.json({ success: true, data: cached, cached: true });
        }

        // Fetch orders using lean select (excluding heavy 3MB+ attachmentUrl data)
        const orders = await prisma.diagnosticOrder.findMany({
            where: {
                status: {
                    in: ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'PENDING']
                }
            },
            select: {
                id: true,
                status: true,
                notes: true,
                createdAt: true,
                updatedAt: true,
                admissionId: true,
                patientId: true,
                doctorId: true,
                patient: {
                    select: {
                        id: true,
                        patientId: true,
                        firstName: true,
                        lastName: true,
                        phone: true,
                        gender: true,
                        age: true,
                    }
                },
                doctor: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                    }
                },
                admission: {
                    select: {
                        id: true,
                        roomNumber: true,
                        bedNumber: true,
                        patient: {
                            select: {
                                id: true,
                                patientId: true,
                                firstName: true,
                                lastName: true,
                                phone: true,
                                gender: true,
                                age: true,
                            }
                        },
                        doctor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                specialization: true,
                            }
                        }
                    }
                },
                items: {
                    select: {
                        id: true,
                        orderId: true,
                        bodyPart: true,
                        scanType: true,
                        cost: true,
                        status: true,
                        result: true,
                        createdAt: true,
                        updatedAt: true,
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            },
            take: 200
        });

        // Only check hasAttachment for the 200 fetched orders' items instead of scanning the entire table
        const itemIds = orders.flatMap(o => o.items.map(i => i.id));
        let attachSet = new Set<string>();
        if (itemIds.length > 0) {
            const placeholders = itemIds.map(() => '?').join(',');
            const attachRows = await prisma.$queryRawUnsafe<{ id: string }[]>(
                `SELECT id FROM diagnostic_order_items WHERE id IN (${placeholders}) AND hasAttachment = 1`,
                ...itemIds
            ).catch(() => [] as { id: string }[]);
            attachSet = new Set((attachRows || []).map((r) => r.id));
        }

        for (const order of orders) {
            for (const item of (order.items as any[])) {
                item.hasAttachment = attachSet.has(item.id);
            }
        }

        setCachedDiagnostics(orders);

        return NextResponse.json({ success: true, data: orders });
    } catch (error) {
        console.error('Error fetching diagnostics:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch diagnostics' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
