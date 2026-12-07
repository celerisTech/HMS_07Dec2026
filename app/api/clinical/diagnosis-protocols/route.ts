import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

function parseDiagnosisTerms(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  let parts: string[] = [];
  if (raw.includes('•')) {
    parts = raw.split('•')
      .map(p => p.replace(/(Additional Observations:|Patient.*Complaints Of:)/gi, '').trim());
  } else {
    parts = raw.split(/[\n,;]+/).map(p => p.trim());
  }
  const cleaned = parts
    .map(p => p.replace(/^[,\.\-\s]+|[,\.\-\s]+$/g, '').trim())
    .filter(p => p.length > 2 && !/^(patient|male|female|presents|with|complaints|additional|observations)/i.test(p));

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of cleaned) {
    const lower = item.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(item);
    }
  }
  return result;
}

async function _hms_GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const diagnosisParam = searchParams.get('diagnosis')?.trim() || '';
    const exact = searchParams.get('exact') === 'true';

    const terms = parseDiagnosisTerms(diagnosisParam);

    // 1. Fetch user-saved diagnosis protocols from hospital_settings
    let allSavedProtocols: any[] = [];
    try {
      const row: any = await (prisma as any).$queryRawUnsafe(
        `SELECT settingValue FROM hospital_settings WHERE settingKey = 'clinical_diagnosis_protocols' LIMIT 1`
      );
      if (row && row.length > 0 && row[0].settingValue) {
        const parsed = JSON.parse(row[0].settingValue);
        if (Array.isArray(parsed)) {
          // Filter out any legacy mock stg IDs
          allSavedProtocols = parsed.filter((p: any) => !p.id.startsWith('stg-1') && !p.id.startsWith('stg-2') && !p.id.startsWith('stg-3') && !p.id.startsWith('stg-4') && !p.id.startsWith('stg-5'));
        }
      }
    } catch (e) {
      console.warn('Error reading clinical_diagnosis_protocols:', e);
    }

    let savedProtocols = allSavedProtocols;
    if (diagnosisParam) {
      if (exact) {
        savedProtocols = allSavedProtocols.filter(p => p.diagnosis.toLowerCase() === diagnosisParam.toLowerCase());
      } else if (terms.length > 0) {
        savedProtocols = allSavedProtocols.filter(p => {
          const protoDiag = (p.diagnosis || '').toLowerCase();
          return terms.some(t => protoDiag.includes(t.toLowerCase()) || t.toLowerCase().includes(protoDiag));
        });
      } else {
        const q = diagnosisParam.toLowerCase();
        savedProtocols = allSavedProtocols.filter(p => (p.diagnosis || '').toLowerCase().includes(q));
      }
    }

    // 2. Fetch real historical OP visits where diagnosis was entered and medications were prescribed
    let historicalVisits: any[] = [];
    try {
      let query = `
        SELECT 
          v.id as visitId, 
          v.diagnosis, 
          v.visitDate,
          p.id as prescriptionId,
          e.firstName as doctorFirstName,
          e.lastName as doctorLastName,
          pi.id as itemId,
          pi.medicineName,
          pi.dosage,
          pi.frequency,
          pi.duration,
          pi.beforeAfterFood,
          pi.instructions,
          pi.route
        FROM op_visits v
        INNER JOIN op_prescriptions p ON p.opVisitId = v.id
        INNER JOIN op_prescription_items pi ON pi.prescriptionId = p.id
        LEFT JOIN employees e ON p.prescribedBy = e.id
        WHERE v.diagnosis IS NOT NULL AND TRIM(v.diagnosis) != ''
      `;

      const params: any[] = [];
      if (diagnosisParam) {
        if (exact) {
          query += ` AND v.diagnosis = ?`;
          params.push(diagnosisParam);
        } else if (terms.length > 0) {
          const clauses = terms.map(() => `v.diagnosis LIKE ?`).join(' OR ');
          query += ` AND (${clauses})`;
          terms.forEach(t => params.push(`%${t}%`));
        } else {
          query += ` AND v.diagnosis LIKE ?`;
          params.push(`%${diagnosisParam}%`);
        }
      }

      query += ` ORDER BY v.visitDate DESC LIMIT 80`;

      const rows: any = await (prisma as any).$queryRawUnsafe(query, ...params);

      // Group rows by visit
      const visitMap = new Map<string, any>();
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (!visitMap.has(row.visitId)) {
            visitMap.set(row.visitId, {
              visitId: row.visitId,
              diagnosis: row.diagnosis,
              visitDate: row.visitDate,
              doctorName: row.doctorFirstName ? `Dr. ${row.doctorFirstName} ${row.doctorLastName || ''}`.trim() : null,
              items: []
            });
          }
          visitMap.get(row.visitId).items.push({
            id: row.itemId,
            name: row.medicineName,
            dosage: row.dosage || '—',
            frequency: row.frequency || '1 - 0 - 0 - 1',
            duration: row.duration ? `× ${row.duration} days` : '× 5 days',
            beforeAfterFood: row.beforeAfterFood || 'After Food',
            instruction: row.instructions || row.beforeAfterFood || 'After Food',
            route: row.route || 'ORAL'
          });
        }
      }

      historicalVisits = Array.from(visitMap.values());
    } catch (e) {
      console.warn('Error querying historical visit prescriptions by diagnosis:', e);
    }

    return NextResponse.json({
      success: true,
      currentDiagnosis: diagnosisParam,
      extractedDiagnoses: terms,
      allSavedProtocols,
      savedProtocols,
      historicalVisits,
      totalFound: savedProtocols.length + historicalVisits.length
    });
  } catch (error: any) {
    console.error('Error fetching diagnosis protocols:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { diagnosis, category, description, items } = body;

    if (!diagnosis || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Diagnosis name and at least one medication are required' },
        { status: 400 }
      );
    }

    // Get current protocols
    const row: any = await (prisma as any).$queryRawUnsafe(
      `SELECT settingValue FROM hospital_settings WHERE settingKey = 'clinical_diagnosis_protocols' LIMIT 1`
    );

    let currentList: any[] = [];
    if (row && row.length > 0 && row[0].settingValue) {
      try {
        currentList = JSON.parse(row[0].settingValue);
        if (!Array.isArray(currentList)) currentList = [];
      } catch {}
    }

    // Check if protocol for this diagnosis already exists, update or add
    const existingIdx = currentList.findIndex(
      p => p.diagnosis.toLowerCase().trim() === diagnosis.toLowerCase().trim()
    );

    const newProtocol = {
      id: existingIdx >= 0 ? currentList[existingIdx].id : `diag-proto-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      diagnosis: diagnosis.trim(),
      category: category?.trim() || 'General OPD',
      description: description?.trim() || `Clinical treatment protocol for ${diagnosis.trim()}`,
      items: items,
      updatedAt: new Date().toISOString()
    };

    let updated: any[];
    if (existingIdx >= 0) {
      updated = [...currentList];
      updated[existingIdx] = newProtocol;
    } else {
      updated = [newProtocol, ...currentList.filter((p: any) => !p.id.startsWith('stg-'))];
    }

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
       VALUES ('clinical_diagnosis_protocols', ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP`,
      JSON.stringify(updated)
    );

    return NextResponse.json({ success: true, data: newProtocol, all: updated });
  } catch (error: any) {
    console.error('Error saving diagnosis protocol:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function _hms_DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Protocol ID required' }, { status: 400 });
    }

    const row: any = await (prisma as any).$queryRawUnsafe(
      `SELECT settingValue FROM hospital_settings WHERE settingKey = 'clinical_diagnosis_protocols' LIMIT 1`
    );

    let currentList: any[] = [];
    if (row && row.length > 0 && row[0].settingValue) {
      try {
        currentList = JSON.parse(row[0].settingValue);
        if (!Array.isArray(currentList)) currentList = [];
      } catch {}
    }

    const updated = currentList.filter((p: any) => p.id !== id);

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
       VALUES ('clinical_diagnosis_protocols', ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP`,
      JSON.stringify(updated)
    );

    return NextResponse.json({ success: true, message: 'Protocol deleted successfully', all: updated });
  } catch (error: any) {
    console.error('Error deleting diagnosis protocol:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
