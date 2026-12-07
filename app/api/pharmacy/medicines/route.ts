import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';

        let query = `
            SELECT 
                bi.id,
                bi.item_code,
                bi.item_name,
                bi.generic_name,
                bi.unit_name,
                bi.sale_rate,
                bi.purchase_rate,
                bi.mrp,
                bi.current_stock,
                bbs.current_stock as branch_stock,
                bi.batch_no,
                bi.expiry_date,
                bi.brand,
                bi.manufacturer,
                bi.is_active
            FROM billing_items bi
            LEFT JOIN billing_branch_stock bbs ON bi.id = bbs.item_id AND bbs.branch_id = 1
            WHERE bi.is_active = 1
        `;

        const queryParams: any[] = [];
        if (search) {
            query += ` AND (bi.item_name LIKE ? OR bi.generic_name LIKE ? OR bi.item_code LIKE ?)`;
            const term = `%${search}%`;
            queryParams.push(term, term, term);
        }

        query += ` ORDER BY bi.item_name ASC`;

        const items: any[] = (await prisma.$queryRawUnsafe(query, ...queryParams)) as any[];

        // Fetch active batch stocks
        const batchRows: any[] = ((await prisma.$queryRawUnsafe(`
            SELECT item_id, SUM(current_stock) as batch_stock
            FROM billing_item_batches
            WHERE is_active = 1
            GROUP BY item_id
        `).catch(() => [])) as any[]) || [];
        const batchStockMap = new Map<number, number>();
        for (const b of batchRows) {
            batchStockMap.set(Number(b.item_id), Math.max(0, Number(b.batch_stock || 0)));
        }

        const formatted = items.map((i) => {
            const hasBatch = batchStockMap.has(Number(i.id)) && (batchStockMap.get(Number(i.id)) || 0) > 0;
            const rawBranchStock = i.branch_stock !== null && i.branch_stock !== undefined ? Number(i.branch_stock) : Number(i.current_stock ?? 0);
            const liveStock = hasBatch
                ? (batchStockMap.get(Number(i.id)) || 0)
                : Math.max(0, rawBranchStock);

            return {
                id: i.id,
                itemId: i.id,
                itemCode: i.item_code,
                itemName: i.item_name,
                genericName: i.generic_name || '',
                displayName: `${i.item_name}${i.generic_name ? ` (${i.generic_name})` : ''}`,
                currentStock: liveStock,
                branchStock: Math.max(0, rawBranchStock),
                saleRate: Number(i.sale_rate ?? 0),
                purchaseRate: Number(i.purchase_rate ?? 0),
                mrp: Number(i.mrp ?? 0),
                unitName: i.unit_name || 'Nos',
                batchNo: i.batch_no || '',
                expiryDate: i.expiry_date ? new Date(i.expiry_date).toISOString() : null,
                brand: i.brand || '',
                manufacturer: i.manufacturer || '',
                isActive: i.is_active === 1
            };
        });

        return NextResponse.json({
            success: true,
            data: formatted
        });
    } catch (error: any) {
        console.error('Error in /api/pharmacy/medicines:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to fetch medicines',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
