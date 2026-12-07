import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
  try {
    let observations: Record<string, unknown>[] = [];
    try {
      observations = (await prisma.$queryRawUnsafe(
        `SELECT id, admissionId, observationDate, temperature, bloodPressure, pulse, respiratoryRate, spO2, notes,
                o2FlowRate, painScore, urineOutput, ivFluids, staffSignature, createdAt, updatedAt
         FROM daily_observations
         WHERE admissionId = ?
         ORDER BY observationDate DESC`,
        params.id
      )) as Record<string, unknown>[];
    } catch {
      observations = (await prisma.$queryRawUnsafe(
        `SELECT id, admissionId, observationDate, temperature, bloodPressure, pulse, respiratoryRate, spO2, notes, createdAt, updatedAt
         FROM daily_observations
         WHERE admissionId = ?
         ORDER BY observationDate DESC`,
        params.id
      )) as Record<string, unknown>[];
    }
    return NextResponse.json(observations);
  } catch (error) {
    console.error('Error fetching observations:', error);
    return NextResponse.json({ error: 'Failed to fetch observations' }, { status: 500 });
  }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const {
      observationDate, temperature, bloodPressure, pulse, respiratoryRate, spO2, notes,
      o2FlowRate, painScore, urineOutput, ivFluids, staffSignature
    } = body;

    const id = crypto.randomUUID();
    const dateVal = observationDate ? new Date(observationDate) : new Date();

    await prisma.$executeRawUnsafe(
      `INSERT INTO daily_observations (
        id, admissionId, observationDate, temperature, bloodPressure, pulse, respiratoryRate, spO2, notes,
        o2FlowRate, painScore, urineOutput, ivFluids, staffSignature, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      id,
      params.id,
      dateVal,
      temperature || null,
      bloodPressure || null,
      pulse || null,
      respiratoryRate || null,
      spO2 || null,
      notes || null,
      o2FlowRate || null,
      painScore || null,
      urineOutput || null,
      ivFluids || null,
      staffSignature || null
    );

    const created = (await prisma.$queryRawUnsafe(
      `SELECT * FROM daily_observations WHERE id = ? LIMIT 1`,
      id
    )) as Record<string, unknown>[];

    return NextResponse.json(created[0] || { id, admissionId: params.id }, { status: 201 });
  } catch (error) {
    console.error('Error creating observation:', error);
    return NextResponse.json({ error: 'Failed to create observation' }, { status: 500 });
  }
}

async function _hms_PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const {
      id, observationDate, temperature, bloodPressure, pulse, respiratoryRate, spO2, notes,
      o2FlowRate, painScore, urineOutput, ivFluids, staffSignature
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Observation ID required for update' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe(
      `UPDATE daily_observations SET
        temperature = ?, bloodPressure = ?, pulse = ?, respiratoryRate = ?, spO2 = ?, notes = ?,
        painScore = ?, o2FlowRate = ?, urineOutput = ?, ivFluids = ?, staffSignature = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE id = ? AND admissionId = ?`,
      temperature || null,
      bloodPressure || null,
      pulse || null,
      respiratoryRate || null,
      spO2 || null,
      notes || null,
      painScore || null,
      o2FlowRate || null,
      urineOutput || null,
      ivFluids || null,
      staffSignature || null,
      id,
      params.id
    );

    const updated = (await prisma.$queryRawUnsafe(
      `SELECT * FROM daily_observations WHERE id = ? LIMIT 1`,
      id
    )) as Record<string, unknown>[];

    return NextResponse.json(updated[0] || { id, admissionId: params.id }, { status: 200 });
  } catch (error) {
    console.error('Error updating observation:', error);
    return NextResponse.json({ error: 'Failed to update observation' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
