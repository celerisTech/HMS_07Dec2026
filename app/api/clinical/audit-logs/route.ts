import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { randomUUID } from 'crypto';

async function _hms_GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patientId');
    const admissionId = searchParams.get('admissionId');
    const module = searchParams.get('module');
    const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 250);

    let whereConditions: string[] = [];
    const params: any[] = [];

    if (patientId) {
      whereConditions.push('patientId = ?');
      params.push(patientId);
    }
    if (admissionId) {
      whereConditions.push('admissionId = ?');
      params.push(admissionId);
    }
    if (module) {
      whereConditions.push('module = ?');
      params.push(module);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    const query = `
      SELECT * FROM clinical_audit_logs
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT ?
    `;
    params.push(limit);

    const logs = await (prisma as any).$queryRawUnsafe(query, ...params);

    return NextResponse.json({
      success: true,
      data: logs
    });
  } catch (error: any) {
    console.error('Error fetching clinical audit logs:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch clinical audit logs: ' + error.message },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      patientId,
      admissionId,
      module,
      action,
      fieldChanged,
      oldValue,
      newValue,
      performedBy,
      userRole
    } = body;

    if (!patientId || !module || !action || !performedBy) {
      return NextResponse.json(
        { success: false, error: 'Missing mandatory audit log fields' },
        { status: 400 }
      );
    }

    const id = randomUUID();
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO clinical_audit_logs (
        id, patientId, admissionId, module, action, fieldChanged,
        oldValue, newValue, performedBy, userRole, ipAddress, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      patientId,
      admissionId || null,
      module,
      action,
      fieldChanged || null,
      typeof oldValue === 'object' ? JSON.stringify(oldValue) : oldValue || null,
      typeof newValue === 'object' ? JSON.stringify(newValue) : newValue || null,
      performedBy,
      userRole || 'STAFF',
      ip,
      now
    );

    return NextResponse.json({
      success: true,
      message: 'Audit log recorded',
      id
    });
  } catch (error: any) {
    console.error('Error writing audit log:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to record audit log: ' + error.message },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
