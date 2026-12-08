import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const statusFilter = searchParams.get('status')?.trim() || 'all';
        const categoryFilter = searchParams.get('category')?.trim() || '';
        const pageParam = searchParams.get('page');
        const limitParam = searchParams.get('limit');
        const forceFresh = searchParams.get('fresh') === 'true';

        const cacheKey = `inventory:stock:${search}:${statusFilter}:${categoryFilter}:${pageParam || 'all'}:${limitParam || 'all'}`;

        const payload = await serverCache.getOrSet(cacheKey, async () => {
        // Query active stock items with effective batch stock
        let query = `
            SELECT 
                bi.id,
                bi.item_code,
                bi.item_name,
                bi.generic_name,
                bi.item_type,
                bi.category_id,
                bc.category_name,
                bi.unit_name,
                bu.unit_symbol,
                bi.purchase_rate,
                bi.sale_rate,
                bi.mrp,
                bi.current_stock,
                bi.minimum_stock_level,
                bi.maximum_stock_level,
                bi.reorder_level,
                bi.batch_no,
                bi.expiry_date,
                bi.brand,
                bi.manufacturer,
                bi.is_active,
                COALESCE(bbs.current_stock, bi.current_stock, 0) as branch_stock,
                bib.batch_stock,
                bib.latest_batch_no,
                bib.latest_expiry_date,
                bi.updated_at
            FROM billing_items bi
            LEFT JOIN billing_categories bc ON bi.category_id = bc.id
            LEFT JOIN billing_units bu ON bi.unit_id = bu.id
            LEFT JOIN billing_branch_stock bbs ON bi.id = bbs.item_id AND bbs.branch_id = 1
            LEFT JOIN (
                SELECT 
                    item_id, 
                    SUM(current_stock) as batch_stock,
                    MAX(batch_no) as latest_batch_no,
                    MAX(expiry_date) as latest_expiry_date
                FROM billing_item_batches
                WHERE is_active = 1
                GROUP BY item_id
            ) bib ON bi.id = bib.item_id
            WHERE bi.is_active = 1
        `;

        const queryParams: any[] = [];

        if (search) {
            query += ` AND (
                bi.item_name LIKE ? OR 
                bi.generic_name LIKE ? OR 
                bi.item_code LIKE ? OR 
                bi.brand LIKE ? OR
                bi.manufacturer LIKE ?
            )`;
            const term = `%${search}%`;
            queryParams.push(term, term, term, term, term);
        }

        if (categoryFilter && categoryFilter !== 'all') {
            query += ` AND (bi.category_id = ? OR bc.category_name = ?)`;
            queryParams.push(categoryFilter, categoryFilter);
        }

        query += ` ORDER BY bi.item_name ASC`;

        const [rawItems, categories] = await Promise.all([
            prisma.$queryRawUnsafe(query, ...queryParams) as Promise<any[]>,
            prisma.$queryRawUnsafe(`
                SELECT DISTINCT id, category_name FROM billing_categories WHERE is_active = 1 ORDER BY category_name ASC
            `).catch(() => []) as Promise<any[]>
        ]);

        // Process and classify stock levels
        const now = new Date();
        const ninetyDaysAhead = new Date();
        ninetyDaysAhead.setDate(now.getDate() + 90);

        let totalStockUnits = 0;
        let totalValuation = 0;
        let inStockCount = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;
        let expiringSoonCount = 0;

        const items = rawItems.map((item) => {
            const hasBatchStock = item.batch_stock !== null && item.batch_stock !== undefined;
            const currentStock = hasBatchStock
                ? Math.max(0, Number(item.batch_stock))
                : Math.max(0, Number(item.current_stock ?? 0));
            const branchStock = hasBatchStock
                ? Math.max(0, Number(item.batch_stock))
                : Math.max(0, Number(item.branch_stock ?? currentStock));
            const minStock = Number(item.minimum_stock_level ?? 0);
            const maxStock = Number(item.maximum_stock_level ?? 0);
            const reorderLevel = Number(item.reorder_level ?? 0);
            const saleRate = Number(item.sale_rate ?? 0);
            const purchaseRate = Number(item.purchase_rate ?? 0);
            const mrp = Number(item.mrp ?? 0);

            // Determine stock status matching Celeris Billing logic
            const effectiveReorder = reorderLevel > 0 ? reorderLevel : (minStock > 0 ? minStock : 5);
            let stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'IN_STOCK';
            let statusLabel = 'In Stock';
            let statusColor = 'emerald';

            if (currentStock <= 0) {
                stockStatus = 'OUT_OF_STOCK';
                statusLabel = 'Out of Stock';
                statusColor = 'rose';
                outOfStockCount++;
            } else if (currentStock <= effectiveReorder) {
                stockStatus = 'LOW_STOCK';
                statusLabel = 'Low Stock';
                statusColor = 'amber';
                lowStockCount++;
            } else {
                stockStatus = 'IN_STOCK';
                statusLabel = 'In Stock';
                statusColor = 'emerald';
                inStockCount++;
            }

            // Expiry check
            const batchNo = item.latest_batch_no || item.batch_no || '';
            const expiryVal = item.latest_expiry_date || item.expiry_date;
            let isExpiringSoon = false;
            let daysUntilExpiry: number | null = null;
            if (expiryVal) {
                const expDate = new Date(expiryVal);
                if (!isNaN(expDate.getTime())) {
                    const diffTime = expDate.getTime() - now.getTime();
                    daysUntilExpiry = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    if (daysUntilExpiry >= 0 && daysUntilExpiry <= 90) {
                        isExpiringSoon = true;
                        expiringSoonCount++;
                    }
                }
            }

            if (currentStock > 0) {
                totalStockUnits += currentStock;
                totalValuation += currentStock * (purchaseRate > 0 ? purchaseRate : saleRate);
            }

            // Stock percentage gauge
            let stockPercentage = 0;
            const ceiling = maxStock > 0 ? maxStock : Math.max(minStock * 2, reorderLevel * 2, 100);
            if (ceiling > 0) {
                stockPercentage = Math.min(100, Math.max(0, Math.round((currentStock / ceiling) * 100)));
            }

            return {
                id: item.id,
                itemCode: item.item_code || `ITM-${item.id}`,
                itemName: item.item_name,
                genericName: item.generic_name || '',
                itemType: item.item_type || 'Goods',
                categoryId: item.category_id,
                categoryName: item.category_name || 'General',
                unitName: item.unit_symbol || item.unit_name || 'Nos',
                purchaseRate,
                saleRate,
                mrp,
                currentStock,
                branchStock,
                minimumStockLevel: minStock,
                maximumStockLevel: maxStock,
                reorderLevel,
                batchNo,
                expiryDate: expiryVal ? new Date(expiryVal).toISOString() : null,
                daysUntilExpiry,
                isExpiringSoon,
                brand: item.brand || '',
                manufacturer: item.manufacturer || '',
                stockStatus,
                statusLabel,
                statusColor,
                stockPercentage,
                isActive: item.is_active === 1,
                updatedAt: item.updated_at
            };
        });

        // Filter by status if requested
        let filteredItems = items;
        if (statusFilter === 'in_stock') {
            filteredItems = items.filter(i => i.stockStatus === 'IN_STOCK');
        } else if (statusFilter === 'low_stock') {
            filteredItems = items.filter(i => i.stockStatus === 'LOW_STOCK');
        } else if (statusFilter === 'out_of_stock') {
            filteredItems = items.filter(i => i.stockStatus === 'OUT_OF_STOCK');
        } else if (statusFilter === 'expiring_soon') {
            filteredItems = items.filter(i => i.isExpiringSoon);
        }

        const totalFiltered = filteredItems.length;
        let pagedItems = filteredItems;
        let paginationMeta: any = undefined;
        if (pageParam || limitParam) {
            const page = Math.max(1, parseInt(pageParam || '1', 10) || 1);
            const limit = Math.min(Math.max(1, parseInt(limitParam || '100', 10) || 100), 500);
            const start = (page - 1) * limit;
            pagedItems = filteredItems.slice(start, start + limit);
            paginationMeta = {
                page,
                limit,
                total: totalFiltered,
                totalPages: Math.ceil(totalFiltered / limit)
            };
        }

        return {
            success: true,
            data: {
                items: pagedItems,
                summary: {
                    totalItems: items.length,
                    inStockCount,
                    lowStockCount,
                    outOfStockCount,
                    expiringSoonCount,
                    totalStockUnits,
                    totalValuation: Math.round(totalValuation * 100) / 100
                },
                categories
            },
            ...(paginationMeta ? { pagination: paginationMeta } : {})
        };
        }, { freshTtlMs: 20_000, staleTtlMs: 120_000, forceFresh });

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error in /api/inventory/stock GET:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to fetch inventory stock',
            details: error?.message || 'Unknown database error'
        }, { status: 500 });
    }
}

async function _hms_PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const {
            itemId,
            currentStock,
            minimumStockLevel,
            maximumStockLevel,
            reorderLevel,
            saleRate,
            purchaseRate,
            mrp,
            batchNo,
            expiryDate,
            reason = 'Manual Stock Level Adjustment',
            notes = '',
            adjustedBy = 'Admin'
        } = body;

        if (!itemId) {
            return NextResponse.json({ success: false, error: 'Item ID is required' }, { status: 400 });
        }

        // Fetch current item state
        const existing: any[] = await prisma.$queryRawUnsafe(
            `SELECT id, current_stock, minimum_stock_level, reorder_level, maximum_stock_level FROM billing_items WHERE id = ? LIMIT 1`,
            itemId
        );

        if (!existing || existing.length === 0) {
            return NextResponse.json({ success: false, error: 'Item not found' }, { status: 404 });
        }

        const prevStock = Number(existing[0].current_stock ?? 0);
        const newStock = currentStock !== undefined ? Number(currentStock) : prevStock;
        const diffQty = newStock - prevStock;

        // Prepare billing_items update
        const updates: string[] = [];
        const params: any[] = [];

        if (currentStock !== undefined) {
            updates.push(`current_stock = ?`);
            params.push(newStock);
        }
        if (minimumStockLevel !== undefined) {
            updates.push(`minimum_stock_level = ?`);
            params.push(Number(minimumStockLevel));
        }
        if (reorderLevel !== undefined) {
            updates.push(`reorder_level = ?`);
            params.push(Number(reorderLevel));
        }
        if (maximumStockLevel !== undefined) {
            updates.push(`maximum_stock_level = ?`);
            params.push(Number(maximumStockLevel));
        }
        if (saleRate !== undefined) {
            updates.push(`sale_rate = ?`);
            params.push(Number(saleRate));
        }
        if (purchaseRate !== undefined) {
            updates.push(`purchase_rate = ?`);
            params.push(Number(purchaseRate));
        }
        if (mrp !== undefined) {
            updates.push(`mrp = ?`);
            params.push(Number(mrp));
        }
        if (batchNo !== undefined) {
            updates.push(`batch_no = ?`);
            params.push(batchNo);
        }
        if (expiryDate !== undefined) {
            updates.push(`expiry_date = ?`);
            params.push(expiryDate ? new Date(expiryDate) : null);
        }

        updates.push(`updated_at = NOW()`);
        params.push(itemId);

        await prisma.$executeRawUnsafe(
            `UPDATE billing_items SET ${updates.join(', ')} WHERE id = ?`,
            ...params
        );

        // Also update branch stock for branch 1 if currentStock changed
        if (currentStock !== undefined) {
            await prisma.$executeRawUnsafe(
                `INSERT INTO billing_branch_stock (business_id, branch_id, item_id, current_stock, created_at, updated_at)
                 VALUES (239, 1, ?, ?, NOW(), NOW())
                 ON DUPLICATE KEY UPDATE current_stock = ?, updated_at = NOW()`,
                itemId, newStock, newStock
            ).catch(err => console.error('Error updating branch stock:', err));

            // Keep billing_item_batches in sync if active batches exist for this item
            await prisma.$executeRawUnsafe(
                `UPDATE billing_item_batches SET current_stock = ?, updated_at = NOW() WHERE item_id = ? AND is_active = 1`,
                newStock, itemId
            ).catch(err => console.error('Error updating item batches:', err));

            // Record in billing_stock_adjustments audit log
            await prisma.$executeRawUnsafe(
                `INSERT INTO billing_stock_adjustments 
                 (item_id, adjustment_type, quantity, previous_stock, new_stock, reason, adjusted_by, notes, adjustment_date, created_at, updated_at, branch_id, business_id)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW(), 1, 239)`,
                itemId,
                diffQty >= 0 ? 'ADDITION' : 'DEDUCTION',
                Math.abs(diffQty),
                prevStock,
                newStock,
                reason,
                adjustedBy,
                notes
            ).catch(err => console.error('Error writing stock adjustment audit log:', err));
        }

        serverCache.invalidatePrefix('inventory:');
        return NextResponse.json({
            success: true,
            message: 'Stock levels updated successfully',
            data: {
                itemId,
                previousStock: prevStock,
                newStock,
                adjustmentDifference: diffQty
            }
        });
    } catch (error: any) {
        console.error('Error in /api/inventory/stock PUT:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to update stock levels',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const body = await request.json();
        const {
            itemName,
            genericName = '',
            itemCode,
            itemType = 'Goods',
            categoryId = null,
            unitName = 'Nos',
            saleRate = 0,
            purchaseRate = 0,
            mrp = 0,
            initialStock = 0,
            minimumStockLevel = 10,
            reorderLevel = 15,
            maximumStockLevel = 100,
            batchNo = '',
            expiryDate = null,
            brand = '',
            manufacturer = ''
        } = body;

        if (!itemName?.trim()) {
            return NextResponse.json({ success: false, error: 'Item name is required' }, { status: 400 });
        }

        // Generate item code if not given
        let finalCode = itemCode?.trim();
        if (!finalCode) {
            const countRow: any[] = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as c FROM billing_items`);
            const nextNum = Number(countRow[0]?.c ?? 0) + 1;
            finalCode = `MED-${String(nextNum).padStart(3, '0')}`;
        }

        const exp = expiryDate ? new Date(expiryDate) : null;

        await prisma.$executeRawUnsafe(
            `INSERT INTO billing_items 
             (item_code, item_name, generic_name, item_type, category_id, unit_name, sale_rate, purchase_rate, mrp,
              opening_stock, current_stock, minimum_stock_level, maximum_stock_level, reorder_level,
              batch_no, expiry_date, brand, manufacturer, is_active, is_stock_item, business_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 239, NOW(), NOW())`,
            finalCode,
            itemName.trim(),
            genericName.trim() || null,
            itemType,
            categoryId || null,
            unitName,
            Number(saleRate) || 0,
            Number(purchaseRate) || 0,
            Number(mrp) || 0,
            Number(initialStock) || 0,
            Number(initialStock) || 0,
            Number(minimumStockLevel) || 0,
            Number(maximumStockLevel) || 0,
            Number(reorderLevel) || 0,
            batchNo?.trim() || null,
            exp,
            brand?.trim() || null,
            manufacturer?.trim() || null
        );

        // Fetch inserted id
        const inserted: any[] = await prisma.$queryRawUnsafe(`SELECT LAST_INSERT_ID() as id`);
        const newId = inserted[0]?.id;

        if (newId && Number(initialStock) > 0) {
            await prisma.$executeRawUnsafe(
                `INSERT INTO billing_branch_stock (business_id, branch_id, item_id, current_stock, created_at, updated_at)
                 VALUES (239, 1, ?, ?, NOW(), NOW())`,
                newId, Number(initialStock)
            ).catch(() => {});
        }

        serverCache.invalidatePrefix('inventory:');
        return NextResponse.json({
            success: true,
            message: 'Stock item added successfully',
            data: { id: newId, itemCode: finalCode, itemName }
        });
    } catch (error: any) {
        console.error('Error in /api/inventory/stock POST:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to create stock item',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'PHARMACIST']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'PHARMACIST']);
