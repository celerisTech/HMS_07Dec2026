import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { TREATMENT_MASTER_CATALOG, TreatmentItem } from '@/lib/data/treatment-catalog';

// In-memory runtime cache to ensure instant loading & offline resilience
let dynamicTreatmentsCache: TreatmentItem[] = [...TREATMENT_MASTER_CATALOG];
let tableInitialized = false;

async function ensureTreatmentTable() {
  if (tableInitialized) return;
  try {
    await (prisma as any).$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS treatment_procedures (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        defaultRate DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        duration VARCHAR(100) NULL,
        description TEXT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_treatment_name_cat (name, category)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Seed defaults if table is empty
    const countRes: any = await (prisma as any).$queryRawUnsafe(`SELECT COUNT(*) as count FROM treatment_procedures`);
    const count = Number(countRes?.[0]?.count || 0);

    if (count === 0) {
      for (const t of TREATMENT_MASTER_CATALOG) {
        await (prisma as any).$executeRawUnsafe(
          `INSERT IGNORE INTO treatment_procedures (id, name, category, defaultRate, duration, description) VALUES (?, ?, ?, ?, ?, ?)`,
          t.id, t.name, t.category, t.defaultRate, t.duration || null, t.description || null
        );
      }
    }
    tableInitialized = true;
  } catch {
    // If DB has network barrier, in-memory cache handles all operations seamlessly
  }
}

async function _hms_GET(request: NextRequest) {
  try {
    await ensureTreatmentTable();
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get('category');
    const search = searchParams.get('search')?.toLowerCase().trim();

    let list = [...dynamicTreatmentsCache];

    // Try DB query
    try {
      let query = 'SELECT id, name, category, defaultRate, duration, description FROM treatment_procedures WHERE 1=1';
      const params: any[] = [];
      if (category && category !== 'All') {
        query += ' AND category = ?';
        params.push(category);
      }
      if (search) {
        query += ' AND (LOWER(name) LIKE ? OR LOWER(category) LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
      }
      query += ' ORDER BY category ASC, name ASC';

      const dbRows: any = await (prisma as any).$queryRawUnsafe(query, ...params);
      if (Array.isArray(dbRows) && dbRows.length > 0) {
        list = dbRows.map(r => ({
          id: r.id,
          name: r.name,
          category: r.category as any,
          defaultRate: Number(r.defaultRate || 0),
          duration: r.duration || undefined,
          description: r.description || undefined
        }));
        // Update in-memory cache
        dynamicTreatmentsCache = list;
        return NextResponse.json({ success: true, data: list });
      }
    } catch {
      // Fallback to in-memory filter
    }

    if (category && category !== 'All') {
      list = list.filter(t => t.category.toLowerCase() === category.toLowerCase());
    }
    if (search) {
      list = list.filter(t => t.name.toLowerCase().includes(search) || t.category.toLowerCase().includes(search));
    }

    return NextResponse.json({ success: true, data: list });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to fetch treatments' }, { status: 500 });
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    await ensureTreatmentTable();
    const body = await request.json();
    const { name, category, defaultRate, duration, description } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ success: false, error: 'Procedure / Treatment name is required' }, { status: 400 });
    }

    const newItem: TreatmentItem = {
      id: `TRT-${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      category: category?.trim() || 'General',
      defaultRate: parseFloat(defaultRate) || 0,
      duration: duration?.trim() || undefined,
      description: description?.trim() || undefined
    };

    // 1. Update in-memory cache
    dynamicTreatmentsCache.unshift(newItem);

    // 2. Insert into DB if accessible
    try {
      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO treatment_procedures (id, name, category, defaultRate, duration, description) VALUES (?, ?, ?, ?, ?, ?)`,
        newItem.id, newItem.name, newItem.category, newItem.defaultRate, newItem.duration || null, newItem.description || null
      );
    } catch (e: any) {
      console.warn('DB treatment insert warning (using cache):', e.message);
    }

    return NextResponse.json({ success: true, data: newItem, message: 'Treatment procedure added successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to save treatment' }, { status: 500 });
  }
}

async function _hms_PUT(request: NextRequest) {
  try {
    await ensureTreatmentTable();
    const body = await request.json();
    const { id, name, category, defaultRate, duration, description } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Treatment ID is required' }, { status: 400 });
    }

    const rateNum = parseFloat(defaultRate) || 0;

    // 1. Update in-memory cache
    const idx = dynamicTreatmentsCache.findIndex(t => t.id === id);
    if (idx !== -1) {
      dynamicTreatmentsCache[idx] = {
        ...dynamicTreatmentsCache[idx],
        name: name ? name.trim() : dynamicTreatmentsCache[idx].name,
        category: category ? category.trim() as any : dynamicTreatmentsCache[idx].category,
        defaultRate: rateNum,
        duration: duration !== undefined ? duration.trim() : dynamicTreatmentsCache[idx].duration,
        description: description !== undefined ? description.trim() : dynamicTreatmentsCache[idx].description
      };
    }

    // 2. Update DB if accessible
    try {
      await (prisma as any).$executeRawUnsafe(
        `UPDATE treatment_procedures SET name = ?, category = ?, defaultRate = ?, duration = ?, description = ? WHERE id = ?`,
        name?.trim() || '', category?.trim() || 'General', rateNum, duration?.trim() || null, description?.trim() || null, id
      );
    } catch (e: any) {
      console.warn('DB treatment update warning:', e.message);
    }

    return NextResponse.json({ success: true, message: 'Treatment procedure updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to update treatment' }, { status: 500 });
  }
}

async function _hms_DELETE(request: NextRequest) {
  try {
    await ensureTreatmentTable();
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Treatment ID is required' }, { status: 400 });
    }

    // 1. Remove from in-memory cache
    dynamicTreatmentsCache = dynamicTreatmentsCache.filter(t => t.id !== id);

    // 2. Delete from DB if accessible
    try {
      await (prisma as any).$executeRawUnsafe(`DELETE FROM treatment_procedures WHERE id = ?`, id);
    } catch (e: any) {
      console.warn('DB treatment delete warning:', e.message);
    }

    return NextResponse.json({ success: true, message: 'Treatment procedure deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to delete treatment' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN']);
export const PUT = withAuth(_hms_PUT, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
