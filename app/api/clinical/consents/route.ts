import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patientId');
    const admissionId = searchParams.get('admissionId');

    let query = `SELECT * FROM patient_consents WHERE 1=1`;
    const params: any[] = [];

    if (admissionId) {
      query += ` AND admissionId = ?`;
      params.push(admissionId);
    } else if (patientId) {
      query += ` AND patientId = ?`;
      params.push(patientId);
    }

    query += ` ORDER BY signedAt DESC`;

    const consents: any = await prisma.$queryRawUnsafe(query, ...params);
    return NextResponse.json(Array.isArray(consents) ? consents : []);
  } catch (error: any) {
    console.error('Error fetching patient consents:', error);
    return NextResponse.json({ error: 'Failed to fetch consents', details: error?.message }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const {
      admissionId,
      patientId,
      consentType,
      title,
      procedureName,
      risksExplained,
      alternativesDiscussed,
      language,
      consentContent,
      patientOrGuardianName,
      relationship,
      signatureDataUrl,
      witnessName,
      witnessSignatureDataUrl,
      doctorName
    } = body;

    if (!patientId || !consentType || !title || !patientOrGuardianName || !signatureDataUrl) {
      return NextResponse.json(
        { error: 'Missing required consent details (Patient, Type, Name, Signature are mandatory)' },
        { status: 400 }
      );
    }

    const consentId = crypto.randomUUID();

    await prisma.$executeRawUnsafe(
      `INSERT INTO patient_consents (
        id, admissionId, patientId, consentType, title, procedureName,
        risksExplained, alternativesDiscussed, language, consentContent,
        patientOrGuardianName, relationship, signatureDataUrl, witnessName,
        witnessSignatureDataUrl, doctorName, status, signedAt, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SIGNED', NOW(), NOW(), NOW())`,
      consentId,
      admissionId || null,
      patientId,
      consentType,
      title,
      procedureName || null,
      risksExplained || null,
      alternativesDiscussed || null,
      language || 'English',
      consentContent,
      patientOrGuardianName,
      relationship || 'Self',
      signatureDataUrl,
      witnessName || null,
      witnessSignatureDataUrl || null,
      doctorName || null
    );

    // Also record an entry in clinical_audit_logs!
    try {
      const auditId = crypto.randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO clinical_audit_logs (
          id, patientId, admissionId, module, action, fieldChanged, newValue, performedBy, timestamp
        ) VALUES (?, ?, ?, 'CONSENT', 'CREATE', 'Informed Consent Signed', ?, ?, NOW())`,
        auditId,
        patientId,
        admissionId || null,
        `Signed ${title} (${consentType}) by ${patientOrGuardianName} (${relationship || 'Self'})`,
        doctorName || 'Clinical Staff'
      );
    } catch (auditErr) {
      console.warn('Audit log write error:', auditErr);
    }

    const created: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM patient_consents WHERE id = ? LIMIT 1`,
      consentId
    );

    return NextResponse.json(created[0] || { id: consentId }, { status: 201 });
  } catch (error: any) {
    console.error('Error recording patient consent:', error);
    return NextResponse.json({ error: 'Failed to record consent', details: error?.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
