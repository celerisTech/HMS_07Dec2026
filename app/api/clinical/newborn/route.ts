import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const motherAdmissionId = searchParams.get('motherAdmissionId');
    const babyUhid = searchParams.get('babyUhid');

    let query = `SELECT * FROM newborn_records WHERE 1=1`;
    const params: any[] = [];

    if (motherAdmissionId) {
      query += ` AND motherAdmissionId = ?`;
      params.push(motherAdmissionId);
    } else if (babyUhid) {
      query += ` AND babyUhid = ?`;
      params.push(babyUhid);
    }

    query += ` ORDER BY createdAt DESC LIMIT 50`;

    const records: any = await prisma.$queryRawUnsafe(query, ...params);
    return NextResponse.json(Array.isArray(records) ? records : []);
  } catch (error: any) {
    console.error('Error fetching newborn records:', error);
    return NextResponse.json({ error: 'Failed to fetch newborn records', details: error?.message }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const {
      babyUhid,
      babyIpNo,
      motherAdmissionId,
      motherUhid,
      babyName,
      gender,
      fatherName,
      address,
      pediatricianName,
      dateOfDelivery,
      timeOfDelivery,
      anp,
      modeOfDelivery,
      apgar1Min,
      apgar5Min,
      complications,
      resuscitationDetails,
      physicalExam,
      birthWeightKg,
      congenitalAnomaly,
      provisionalDiagnosis,
      finalDiagnosis
    } = body;

    if (!babyName || !pediatricianName || !dateOfDelivery || !timeOfDelivery) {
      return NextResponse.json(
        { error: 'Missing required newborn fields (Baby Name, Pediatrician, Date & Time of delivery)' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const generatedBabyUhid = babyUhid || `BABY-${Date.now().toString().slice(-6)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO newborn_records (
        id, babyUhid, babyIpNo, motherAdmissionId, motherUhid, babyName, gender,
        fatherName, address, pediatricianName, dateOfDelivery, timeOfDelivery,
        anp, modeOfDelivery, apgar1Min, apgar5Min, complications, resuscitationDetails,
        physicalExam, birthWeightKg, congenitalAnomaly, provisionalDiagnosis,
        finalDiagnosis, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      id,
      generatedBabyUhid,
      babyIpNo || null,
      motherAdmissionId || null,
      motherUhid || null,
      babyName,
      gender || 'M',
      fatherName || null,
      address || null,
      pediatricianName,
      new Date(dateOfDelivery),
      timeOfDelivery,
      anp || null,
      modeOfDelivery || 'NORMAL',
      apgar1Min !== undefined ? parseInt(apgar1Min, 10) : null,
      apgar5Min !== undefined ? parseInt(apgar5Min, 10) : null,
      complications || null,
      resuscitationDetails || null,
      physicalExam ? JSON.stringify(physicalExam) : null,
      birthWeightKg ? parseFloat(birthWeightKg) : null,
      congenitalAnomaly || null,
      provisionalDiagnosis || null,
      finalDiagnosis || null
    );

    const saved: any = await prisma.$queryRawUnsafe(`SELECT * FROM newborn_records WHERE id = ? LIMIT 1`, id);
    return NextResponse.json(saved[0] || { id, babyUhid: generatedBabyUhid }, { status: 201 });
  } catch (error: any) {
    console.error('Error recording newborn case sheet:', error);
    return NextResponse.json({ error: 'Failed to record newborn case sheet', details: error?.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
