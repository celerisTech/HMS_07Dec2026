import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ICD10_MASTER_DATA, searchICD10InMemory, ICD10Entry } from '@/lib/data/icd10-catalog';

async function _hms_GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim() || '';
    const category = searchParams.get('category')?.trim() || '';
    const limit = Math.min(parseInt(searchParams.get('limit') || '35'), 100);

    // 1. Search in-memory WHO Master dataset first
    const inMemoryResults = searchICD10InMemory(q, category, limit);

    // 2. Also query custom/database ICD-10 entries if available
    let dbResults: ICD10Entry[] = [];
    try {
      let whereConditions: string[] = [];
      const params: any[] = [];

      if (q) {
        whereConditions.push('(code LIKE ? OR description LIKE ?)');
        params.push(`%${q}%`, `%${q}%`);
      }

      if (category && category !== 'All') {
        whereConditions.push('category = ?');
        params.push(category);
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      const query = `
        SELECT id, code, description, category, isCommon
        FROM icd10_codes
        ${whereClause}
        ORDER BY isCommon DESC, code ASC
        LIMIT ?
      `;
      params.push(limit);

      const raw = await (prisma as any).$queryRawUnsafe(query, ...params);
      if (Array.isArray(raw)) {
        dbResults = raw.map((r: any) => ({
          id: r.id || r.code,
          code: r.code,
          description: r.description,
          chapter: r.chapter || 'Clinical Diagnoses & ICD-10',
          sectionRef: r.sectionRef || r.category || 'General',
          section: `${r.code} - ${r.description}`,
          subSection: r.subSection || '',
          category: r.category || 'General',
          isCommon: Boolean(r.isCommon)
        }));
      }
    } catch {
      // Database might be using memory catalog
    }

    // Combine & deduplicate by code
    const map = new Map<string, ICD10Entry>();
    inMemoryResults.forEach(item => map.set(item.code, item));
    dbResults.forEach(item => {
      if (!map.has(item.code)) {
        map.set(item.code, item);
      }
    });

    const combined = Array.from(map.values()).slice(0, limit);

    return NextResponse.json({
      success: true,
      data: combined,
      count: combined.length
    });
  } catch (error: any) {
    console.error('Error searching ICD-10 codes:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to search ICD-10 codes: ' + error.message },
      { status: 500 }
    );
  }
}

// POST: Add new custom diagnosis / ICD-10 guideline dynamically
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { code, description, chapter, sectionRef, category = 'General', isCommon = false } = body;

    if (!code || !description) {
      return NextResponse.json({ success: false, error: 'Code and description are required' }, { status: 400 });
    }

    const newEntry: ICD10Entry = {
      id: code.trim().toUpperCase(),
      code: code.trim().toUpperCase(),
      description: description.trim(),
      chapter: chapter?.trim() || 'Custom Clinical Guidelines',
      sectionRef: sectionRef?.trim() || 'General',
      section: `${code.trim().toUpperCase()} - ${description.trim()}`,
      category: category.trim(),
      isCommon: Boolean(isCommon)
    };

    // Save to in-memory catalog
    const existingIdx = ICD10_MASTER_DATA.findIndex(i => i.code === newEntry.code);
    if (existingIdx >= 0) {
      ICD10_MASTER_DATA[existingIdx] = newEntry;
    } else {
      ICD10_MASTER_DATA.unshift(newEntry);
    }

    // Try saving to database table if available
    try {
      await (prisma as any).$queryRawUnsafe(
        `INSERT INTO icd10_codes (id, code, description, category, isCommon) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE description = VALUES(description), category = VALUES(category)`,
        newEntry.id, newEntry.code, newEntry.description, newEntry.category, newEntry.isCommon ? 1 : 0
      );
    } catch {
      // Table might not exist or non-raw
    }

    return NextResponse.json({
      success: true,
      data: newEntry,
      message: 'ICD-10 guideline registered successfully'
    });
  } catch (error: any) {
    console.error('Error adding ICD-10 guideline:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to add ICD-10 guideline' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
