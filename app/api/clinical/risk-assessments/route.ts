import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { randomUUID } from 'crypto';

async function _hms_GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const admissionId = searchParams.get('admissionId');
    const patientId = searchParams.get('patientId');
    const type = searchParams.get('type');

    let whereClause = '1=1';
    const params: any[] = [];

    if (admissionId) {
      whereClause += ' AND admissionId = ?';
      params.push(admissionId);
    }
    if (patientId) {
      whereClause += ' AND patientId = ?';
      params.push(patientId);
    }
    if (type) {
      whereClause += ' AND assessmentType = ?';
      params.push(type);
    }

    const query = `
      SELECT * FROM clinical_risk_assessments 
      WHERE ${whereClause} 
      ORDER BY assessedAt DESC, createdAt DESC
    `;

    const records = await (prisma as any).$queryRawUnsafe(query, ...params);

    // Parse JSON details if needed
    const parsed = records.map((r: any) => {
      let parsedDetails = r.details;
      try {
        if (typeof r.details === 'string') {
          parsedDetails = JSON.parse(r.details);
        }
      } catch {}
      return {
        ...r,
        details: parsedDetails
      };
    });

    return NextResponse.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error('Error fetching risk assessments:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch risk assessments: ' + error.message },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      admissionId,
      patientId,
      assessmentType, // 'MORSE_FALL' | 'BRADEN_BEDSORE'
      totalScore,
      riskLevel,      // 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'
      details,
      interventions,
      assessedBy
    } = body;

    if (!admissionId || !patientId || !assessmentType || totalScore === undefined || !riskLevel || !assessedBy) {
      return NextResponse.json(
        { success: false, error: 'Missing mandatory risk assessment fields' },
        { status: 400 }
      );
    }

    const id = randomUUID();
    const detailsStr = typeof details === 'string' ? details : JSON.stringify(details || {});
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO clinical_risk_assessments (
        id, admissionId, patientId, assessmentType, totalScore, riskLevel,
        details, interventions, assessedBy, assessedAt, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      admissionId,
      patientId,
      assessmentType,
      Number(totalScore),
      riskLevel,
      detailsStr,
      interventions || '',
      assessedBy,
      now,
      now
    );

    // Audit log entry for NABH compliance
    try {
      const auditId = randomUUID();
      const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO clinical_audit_logs (
          id, patientId, admissionId, module, action, fieldChanged,
          oldValue, newValue, performedBy, userRole, ipAddress, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        auditId,
        patientId,
        admissionId,
        'RISK_ASSESSMENT',
        'CREATE',
        assessmentType,
        null,
        JSON.stringify({ score: totalScore, riskLevel, interventions }),
        assessedBy,
        'NURSE / CLINICIAN',
        ip,
        now
      );
    } catch (auditErr) {
      console.error('Audit log write error:', auditErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Risk assessment saved successfully',
      data: { id, assessmentType, totalScore, riskLevel, assessedAt: now }
    });
  } catch (error: any) {
    console.error('Error creating risk assessment:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create risk assessment: ' + error.message },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
