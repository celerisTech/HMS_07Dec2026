import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const forceFresh = searchParams.get('fresh') === 'true';

    if (!forceFresh) {
      const cached = ipServerCache.getSurgicalNotes(params.id);
      if (cached) return NextResponse.json(cached);
    }

    const notes: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM surgical_notes WHERE admissionId = ? ORDER BY procedureDate ASC, createdAt ASC`,
      params.id
    );
    const result = Array.isArray(notes) ? notes : [];
    ipServerCache.setSurgicalNotes(params.id, result);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching surgical notes:', error);
    return NextResponse.json({ error: 'Failed to fetch surgical notes' }, { status: 500 });
  }
}



async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const {
      surgeryName,
      procedureDate,
      surgeryTime,
      surgeonName,
      assistantSurgeon,
      anesthesiologist,
      anesthesiaType,
      preOpDiagnosis,
      postOpDiagnosis,
      operativeFindings,
      surgicalTechnique,
      implants,
      bloodLoss,
      specimensSent,
      postOpInstructions,
      status
    } = body;

    if (!surgeryName || !surgeryName.trim()) {
      return NextResponse.json({ error: 'Surgery / Procedure Name is required' }, { status: 400 });
    }
    if (!surgeonName || !surgeonName.trim()) {
      return NextResponse.json({ error: 'Surgeon Name is required' }, { status: 400 });
    }

    const noteId = crypto.randomUUID();
    const pDate = procedureDate ? new Date(procedureDate) : new Date();

    await prisma.$executeRawUnsafe(
      `INSERT INTO surgical_notes (
        id, admissionId, surgeryName, procedureDate, surgeryTime, surgeonName,
        assistantSurgeon, anesthesiologist, anesthesiaType, preOpDiagnosis,
        postOpDiagnosis, operativeFindings, surgicalTechnique, implants,
        bloodLoss, specimensSent, postOpInstructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      noteId,
      params.id,
      surgeryName.trim(),
      pDate,
      surgeryTime || '',
      surgeonName.trim(),
      assistantSurgeon || '',
      anesthesiologist || '',
      anesthesiaType || 'General Anesthesia',
      preOpDiagnosis || '',
      postOpDiagnosis || '',
      operativeFindings || '',
      surgicalTechnique || '',
      implants || '',
      bloodLoss || '',
      specimensSent || '',
      postOpInstructions || '',
      status || 'COMPLETED'
    );

    // Also sync to IPProcedure table if available
    try {
      await prisma.iPProcedure.create({
        data: {
          admissionId: params.id,
          procedureName: surgeryName.trim(),
          procedureDate: pDate,
          performedBy: surgeonName.trim(),
          notes: operativeFindings ? `Operative Findings: ${operativeFindings}` : undefined,
          status: 'COMPLETED'
        }
      });
    } catch (e) {
      console.warn('Could not mirror to iPProcedure:', e);
    }

    const created: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM surgical_notes WHERE id = ? LIMIT 1`,
      noteId
    );

    ipServerCache.invalidateSurgicalNotes(params.id);
    ipServerCache.invalidateAdmissionDetails(params.id);

    return NextResponse.json(created[0] || { id: noteId });
  } catch (error) {
    console.error('Error creating surgical note:', error);
    return NextResponse.json({ error: 'Failed to record surgical note' }, { status: 500 });
  }
}

async function _hms_PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const {
      id,
      surgeryName,
      procedureDate,
      surgeryTime,
      surgeonName,
      assistantSurgeon,
      anesthesiologist,
      anesthesiaType,
      preOpDiagnosis,
      postOpDiagnosis,
      operativeFindings,
      surgicalTechnique,
      implants,
      bloodLoss,
      specimensSent,
      postOpInstructions,
      status
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Note ID is required for update' }, { status: 400 });
    }
    if (!surgeryName || !surgeryName.trim()) {
      return NextResponse.json({ error: 'Surgery / Procedure Name is required' }, { status: 400 });
    }
    if (!surgeonName || !surgeonName.trim()) {
      return NextResponse.json({ error: 'Surgeon Name is required' }, { status: 400 });
    }

    const pDate = procedureDate ? new Date(procedureDate) : new Date();

    await prisma.$executeRawUnsafe(
      `UPDATE surgical_notes SET
        surgeryName = ?,
        procedureDate = ?,
        surgeryTime = ?,
        surgeonName = ?,
        assistantSurgeon = ?,
        anesthesiologist = ?,
        anesthesiaType = ?,
        preOpDiagnosis = ?,
        postOpDiagnosis = ?,
        operativeFindings = ?,
        surgicalTechnique = ?,
        implants = ?,
        bloodLoss = ?,
        specimensSent = ?,
        postOpInstructions = ?,
        status = ?
      WHERE id = ? AND admissionId = ?`,
      surgeryName.trim(),
      pDate,
      surgeryTime || '',
      surgeonName.trim(),
      assistantSurgeon || '',
      anesthesiologist || '',
      anesthesiaType || 'General Anesthesia',
      preOpDiagnosis || '',
      postOpDiagnosis || '',
      operativeFindings || '',
      surgicalTechnique || '',
      implants || '',
      bloodLoss || '',
      specimensSent || '',
      postOpInstructions || '',
      status || 'COMPLETED',
      id,
      params.id
    );

    const updated: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM surgical_notes WHERE id = ? LIMIT 1`,
      id
    );

    ipServerCache.invalidateSurgicalNotes(params.id);
    ipServerCache.invalidateAdmissionDetails(params.id);

    return NextResponse.json(updated[0] || { id });
  } catch (error) {
    console.error('Error updating surgical note:', error);
    return NextResponse.json({ error: 'Failed to update surgical note' }, { status: 500 });
  }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const noteId = searchParams.get('noteId');

    if (!noteId) {
      return NextResponse.json({ error: 'Note ID is required' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe(
      `DELETE FROM surgical_notes WHERE id = ? AND admissionId = ?`,
      noteId,
      params.id
    );

    ipServerCache.invalidateSurgicalNotes(params.id);
    ipServerCache.invalidateAdmissionDetails(params.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting surgical note:', error);
    return NextResponse.json({ error: 'Failed to delete surgical note' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
