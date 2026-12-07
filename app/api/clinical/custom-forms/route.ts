import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';
import { CustomFormDefinition } from '@/lib/reports/custom-forms-types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

let tableEnsured = false;
const FALLBACK_DIR = path.join(process.cwd(), 'data');
const FALLBACK_FILE = path.join(FALLBACK_DIR, 'custom_forms_registry.json');

function ensureFallbackFile(): void {
  try {
    if (!fs.existsSync(FALLBACK_DIR)) {
      fs.mkdirSync(FALLBACK_DIR, { recursive: true });
    }
    if (!fs.existsSync(FALLBACK_FILE)) {
      fs.writeFileSync(FALLBACK_FILE, JSON.stringify([], null, 2), 'utf8');
    }
  } catch (err) {
    console.error('Error creating fallback directory/file:', err);
  }
}

function readFallbackForms(): CustomFormDefinition[] {
  try {
    ensureFallbackFile();
    const raw = fs.readFileSync(FALLBACK_FILE, 'utf8');
    return JSON.parse(raw || '[]');
  } catch {
    return [];
  }
}

function saveFallbackForms(forms: CustomFormDefinition[]): void {
  try {
    ensureFallbackFile();
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(forms, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing fallback custom forms:', err);
  }
}

async function ensureTable(): Promise<void> {
  if (tableEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS clinical_custom_form_definitions (
        id VARCHAR(64) PRIMARY KEY,
        code VARCHAR(64) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) DEFAULT 'INPATIENT_MONITORING',
        stage VARCHAR(100) DEFAULT 'STAGE_WARD_MONITORING',
        description TEXT,
        pageCount INT DEFAULT 1,
        imageUrl LONGTEXT,
        schemaJson LONGTEXT NOT NULL,
        isActive BOOLEAN DEFAULT TRUE,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    tableEnsured = true;
  } catch (err) {
    console.warn('Database table creation warning (using file fallback if needed):', err);
    tableEnsured = true;
  }
}

async function _hms_GET(req: NextRequest) {
  try {
    await ensureTable();
    let dbForms: any[] = [];
    try {
      dbForms = await prisma.$queryRawUnsafe(
        'SELECT * FROM clinical_custom_form_definitions WHERE isActive = TRUE ORDER BY code ASC'
      );
    } catch {
      dbForms = [];
    }

    if (Array.isArray(dbForms) && dbForms.length > 0) {
      const parsed = dbForms.map(f => {
        let sections = [];
        try {
          sections = JSON.parse(f.schemaJson);
        } catch {
          sections = [];
        }
        return {
          id: f.id,
          code: f.code,
          title: f.title,
          category: f.category || 'INPATIENT_MONITORING',
          stage: f.stage || 'STAGE_WARD_MONITORING',
          description: f.description || '',
          pageCount: Number(f.pageCount) || 1,
          imageUrl: f.imageUrl || '',
          sections,
          isActive: Boolean(f.isActive),
          createdAt: f.createdAt,
          updatedAt: f.updatedAt
        };
      });
      return NextResponse.json({ success: true, data: parsed });
    }

    // Fallback to local file store
    const fallback = readFallbackForms().filter(f => f.isActive !== false);
    return NextResponse.json({ success: true, data: fallback });
  } catch (error: any) {
    console.error('Error fetching custom form definitions:', error);
    const fallback = readFallbackForms();
    return NextResponse.json({ success: true, data: fallback });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    await ensureTable();
    const body = await req.json();
    const {
      id = `cust_${Date.now()}`,
      code,
      title,
      category = 'INPATIENT_MONITORING',
      stage = 'STAGE_WARD_MONITORING',
      description = '',
      pageCount = 1,
      imageUrl = '',
      sections = []
    } = body;

    if (!code || !title) {
      return NextResponse.json(
        { success: false, error: 'Form Code and Title are required' },
        { status: 400 }
      );
    }

    const cleanCode = String(code).trim().toUpperCase();
    const schemaJson = JSON.stringify(sections);

    // Save to database
    let dbSuccess = false;
    try {
      await prisma.$executeRawUnsafe(
        `INSERT INTO clinical_custom_form_definitions (
          id, code, title, category, stage, description, pageCount, imageUrl, schemaJson, isActive, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          category = VALUES(category),
          stage = VALUES(stage),
          description = VALUES(description),
          pageCount = VALUES(pageCount),
          imageUrl = VALUES(imageUrl),
          schemaJson = VALUES(schemaJson),
          isActive = TRUE,
          updatedAt = CURRENT_TIMESTAMP`,
        id,
        cleanCode,
        title.trim(),
        category,
        stage,
        description,
        Number(pageCount) || 1,
        imageUrl || '',
        schemaJson
      );
      dbSuccess = true;
    } catch (e) {
      console.warn('Failed to insert into DB, falling back to JSON:', e);
    }

    // Always keep fallback JSON file in sync
    const fallbackList = readFallbackForms();
    const existingIdx = fallbackList.findIndex(f => f.code.toUpperCase() === cleanCode);
    const newForm: CustomFormDefinition = {
      id,
      code: cleanCode,
      title: title.trim(),
      category,
      stage,
      description,
      pageCount: Number(pageCount) || 1,
      imageUrl: imageUrl || '',
      sections,
      isActive: true,
      updatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      fallbackList[existingIdx] = { ...fallbackList[existingIdx], ...newForm };
    } else {
      fallbackList.push({ ...newForm, createdAt: new Date().toISOString() });
    }
    saveFallbackForms(fallbackList);

    return NextResponse.json({
      success: true,
      message: `Form ${cleanCode} saved successfully`,
      data: newForm
    });
  } catch (error: any) {
    console.error('Error saving custom form:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function _hms_DELETE(req: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code');
    const id = searchParams.get('id');

    if (!code && !id) {
      return NextResponse.json({ success: false, error: 'Code or ID required' }, { status: 400 });
    }

    if (code) {
      try {
        await prisma.$executeRawUnsafe(
          'UPDATE clinical_custom_form_definitions SET isActive = FALSE WHERE code = ?',
          code.toUpperCase()
        );
      } catch {}
      const fallbackList = readFallbackForms().map(f =>
        f.code.toUpperCase() === code.toUpperCase() ? { ...f, isActive: false } : f
      );
      saveFallbackForms(fallbackList);
    } else if (id) {
      try {
        await prisma.$executeRawUnsafe(
          'UPDATE clinical_custom_form_definitions SET isActive = FALSE WHERE id = ?',
          id
        );
      } catch {}
      const fallbackList = readFallbackForms().map(f =>
        f.id === id ? { ...f, isActive: false } : f
      );
      saveFallbackForms(fallbackList);
    }

    return NextResponse.json({ success: true, message: 'Form deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
