import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { randomUUID } from 'crypto';
import { incidentFilterSchema, incidentCreateSchema, incidentPatchSchema } from '@/lib/validations/clinical-incident';
import { getNextSequenceValue } from '@/lib/services/sequence.service';

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const filterResult = incidentFilterSchema.safeParse({
      department: searchParams.get('department') || undefined,
      status: searchParams.get('status') || undefined,
      severity: searchParams.get('severity') || undefined,
    });

    const department = filterResult.success ? filterResult.data.department : undefined;
    const status = filterResult.success ? filterResult.data.status : undefined;
    const severity = filterResult.success ? filterResult.data.severity : undefined;

    let query = `SELECT * FROM clinical_incidents WHERE 1=1`;
    const params: any[] = [];

    if (department) {
      query += ` AND department = ?`;
      params.push(department);
    }
    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }
    if (severity) {
      query += ` AND severity = ?`;
      params.push(severity);
    }

    query += ` ORDER BY incidentDate DESC, createdAt DESC`;

    const incidents: any = await prisma.$queryRawUnsafe(query, ...params);
    const mapped = (Array.isArray(incidents) ? incidents : []).map((inc: any) => {
      let category = inc.category || 'OTHER';
      let title = inc.title || '';
      let cleanDescription = inc.description || '';

      if (cleanDescription && typeof cleanDescription === 'string' && cleanDescription.startsWith('[')) {
        const closeIdx = cleanDescription.indexOf(']');
        if (closeIdx > 1) {
          category = cleanDescription.substring(1, closeIdx);
          const rest = cleanDescription.substring(closeIdx + 1).trim();
          const colonIdx = rest.indexOf(':');
          if (colonIdx > -1) {
            title = rest.substring(0, colonIdx).trim();
            cleanDescription = rest.substring(colonIdx + 1).trim();
          } else {
            title = rest;
          }
        }
      }

      if (!title) {
        title = inc.incidentNumber ? `Incident ${inc.incidentNumber}` : 'Clinical Incident';
      }

      return {
        ...inc,
        category: inc.category || category,
        title: inc.title || title,
        cleanDescription,
        reportedBy: inc.reporterName || inc.reportedBy || 'Staff Nurse'
      };
    });
    return NextResponse.json(mapped);
  } catch (error: any) {
    console.error('Error fetching clinical incidents:', error);
    return NextResponse.json({ error: 'Failed to fetch incidents', details: error?.message }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const rawBody = await request.json();
    const parseResult = incidentCreateSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parseResult.data;
    const incidentId = randomUUID();
    const year = new Date().getFullYear();
    const prefix = `INC-${year}-`;

    let nextSeq = await getNextSequenceValue(`INC-${year}`, async () => {
      const existingIncidents: any = await prisma.$queryRawUnsafe(
        `SELECT incidentNumber FROM clinical_incidents WHERE incidentNumber LIKE ?`,
        `${prefix}%`
      );
      let maxNum = 0;
      if (Array.isArray(existingIncidents)) {
        for (const row of existingIncidents) {
          if (row?.incidentNumber) {
            const suffix = String(row.incidentNumber).replace(prefix, '');
            const parsed = parseInt(suffix, 10);
            if (!isNaN(parsed) && parsed > maxNum) {
              maxNum = parsed;
            }
          }
        }
      }
      return maxNum;
    });
    let incidentNumber = `${prefix}${String(nextSeq).padStart(4, '0')}`;

    let inserted = false;
    let attempts = 0;
    while (!inserted && attempts < 10) {
      attempts++;
      try {
        await prisma.$executeRawUnsafe(
          `INSERT INTO clinical_incidents (
            id, incidentNumber, incidentDate, incidentTime, department, location,
            incidentType, severity, isAnonymous, reporterName, reporterRole,
            patientId, patientName, description, immediateActionTaken,
            status, createdAt, updatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REPORTED', NOW(), NOW())`,
          incidentId,
          incidentNumber,
          body.incidentDate || new Date().toISOString().split('T')[0],
          body.incidentTime || new Date().toTimeString().split(' ')[0].slice(0, 5),
          body.department,
          body.location || body.department,
          body.incidentType,
          body.severity,
          body.isAnonymous ? 1 : 0,
          body.isAnonymous ? null : (body.reporterName || null),
          body.isAnonymous ? null : (body.reporterRole || null),
          body.patientId || null,
          body.patientName || null,
          body.description,
          body.immediateActionTaken || 'None recorded'
        );
        inserted = true;
      } catch (insertErr: any) {
        const msg = String(insertErr?.message || '');
        if (msg.includes('Duplicate entry') && msg.includes('incidentNumber')) {
          nextSeq++;
          incidentNumber = `${prefix}${String(nextSeq).padStart(4, '0')}`;
        } else {
          throw insertErr;
        }
      }
    }

    const created: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM clinical_incidents WHERE id = ? LIMIT 1`,
      incidentId
    );

    const row = created?.[0] || { id: incidentId, incidentNumber };
    const safeItem = JSON.parse(
      JSON.stringify(row, (key, value) => (typeof value === 'bigint' ? Number(value) : value))
    );

    return NextResponse.json(safeItem, { status: 201 });
  } catch (error: any) {
    console.error('Error logging incident:', error);
    return NextResponse.json({ error: 'Failed to log incident', details: error?.message }, { status: 500 });
  }
}

async function _hms_PATCH(request: Request) {
  try {
    const rawBody = await request.json();
    const parseResult = incidentPatchSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parseResult.data;
    const fiveWhysStr = typeof body.fiveWhys === 'object' ? JSON.stringify(body.fiveWhys) : (body.fiveWhys || null);
    const isClosing = body.status === 'CLOSED' || body.status === 'CAPA_IMPLEMENTED';
    const closedAtValue = isClosing ? new Date() : null;

    if (isClosing) {
      await prisma.$executeRawUnsafe(
        `UPDATE clinical_incidents SET
          fiveWhys = COALESCE(?, fiveWhys),
          rootCause = COALESCE(?, rootCause),
          correctiveAction = COALESCE(?, correctiveAction),
          preventiveAction = COALESCE(?, preventiveAction),
          status = COALESCE(?, status),
          investigatedBy = COALESCE(?, investigatedBy),
          closedAt = COALESCE(?, closedAt),
          updatedAt = NOW()
        WHERE id = ?`,
        fiveWhysStr,
        body.rootCause || null,
        body.correctiveAction || null,
        body.preventiveAction || null,
        body.status || null,
        body.investigatedBy || null,
        closedAtValue,
        body.id
      );
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE clinical_incidents SET
          fiveWhys = COALESCE(?, fiveWhys),
          rootCause = COALESCE(?, rootCause),
          correctiveAction = COALESCE(?, correctiveAction),
          preventiveAction = COALESCE(?, preventiveAction),
          status = COALESCE(?, status),
          investigatedBy = COALESCE(?, investigatedBy),
          updatedAt = NOW()
        WHERE id = ?`,
        fiveWhysStr,
        body.rootCause || null,
        body.correctiveAction || null,
        body.preventiveAction || null,
        body.status || null,
        body.investigatedBy || null,
        body.id
      );
    }

    const updated: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM clinical_incidents WHERE id = ? LIMIT 1`,
      body.id
    );

    const updatedRow = updated?.[0] || { id: body.id, status: body.status };
    const safeUpdated = JSON.parse(
      JSON.stringify(updatedRow, (key, value) => (typeof value === 'bigint' ? Number(value) : value))
    );

    return NextResponse.json(safeUpdated);
  } catch (error: any) {
    console.error('Error updating incident RCA/CAPA:', error);
    return NextResponse.json({ error: 'Failed to update RCA/CAPA', details: error?.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE']);
