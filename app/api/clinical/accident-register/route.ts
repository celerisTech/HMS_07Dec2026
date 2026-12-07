import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const uhid = searchParams.get('uhid');
    const arNumber = searchParams.get('arNumber');

    let query = `SELECT * FROM accident_registers WHERE 1=1`;
    const params: any[] = [];

    if (arNumber) {
      query += ` AND arNumber = ?`;
      params.push(arNumber);
    } else if (uhid) {
      query += ` AND uhid = ?`;
      params.push(uhid);
    }

    query += ` ORDER BY createdAt DESC LIMIT 50`;

    const records: any = await prisma.$queryRawUnsafe(query, ...params);
    return NextResponse.json(Array.isArray(records) ? records : []);
  } catch (error: any) {
    console.error('Error fetching accident register records:', error);
    return NextResponse.json({ error: 'Failed to fetch accident registers', details: error?.message }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const {
      uhid,
      ipNumber,
      patientName,
      age,
      gender,
      fatherOrHusbandName,
      occupation,
      address,
      phone,
      identificationMarks,
      modeOfArrival,
      broughtBy,
      relationship,
      isPoliceInformed,
      policeStation,
      policeIntimationDate,
      foilNumber,
      emergencyType,
      mechanismOfInjury,
      thirdPartyVehicleNo,
      siteOfAccident,
      landmark,
      incidentDateTime,
      injuriesSustained,
      injuryNature,
      isDyingDeclaration,
      outcome,
      referredHospital,
      doctorName,
      doctorRegNo,
      patientOrAttenderSignature,
      doctorSignature,
      bodyDiagramMarkers
    } = body;

    if (!uhid || !patientName || !modeOfArrival || !broughtBy || !emergencyType || !doctorName) {
      return NextResponse.json(
        { error: 'Missing mandatory MLC fields (UHID, Patient Name, Arrival Mode, Brought By, Emergency Type, Doctor Name)' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const year = new Date().getFullYear();
    const countResult: any = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as total FROM accident_registers`);
    const seq = (parseInt(countResult[0]?.total || 0, 10) + 1).toString().padStart(4, '0');
    const generatedArNo = body.arNumber || `AR/${year}/${seq}`;
    const generatedFoilNo = body.foilNumber || `FOIL-${year}-${seq}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO accident_registers (
        id, arNumber, ipNumber, uhid, patientName, age, gender, fatherOrHusbandName,
        occupation, address, phone, identificationMarks, modeOfArrival, broughtBy,
        relationship, isPoliceInformed, policeStation, policeIntimationDate, foilNumber,
        emergencyType, mechanismOfInjury, thirdPartyVehicleNo, siteOfAccident, landmark,
        incidentDateTime, injuriesSustained, injuryNature, isDyingDeclaration, outcome,
        referredHospital, doctorName, doctorRegNo, patientOrAttenderSignature, doctorSignature,
        bodyDiagramMarkers, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      id,
      generatedArNo,
      ipNumber || null,
      uhid,
      patientName,
      parseInt(age || 0, 10),
      gender || 'M',
      fatherOrHusbandName || null,
      occupation || null,
      address || null,
      phone || null,
      identificationMarks ? JSON.stringify(identificationMarks) : null,
      modeOfArrival,
      broughtBy,
      relationship || null,
      isPoliceInformed ? 1 : 0,
      policeStation || null,
      policeIntimationDate ? new Date(policeIntimationDate) : null,
      generatedFoilNo,
      emergencyType,
      mechanismOfInjury || null,
      thirdPartyVehicleNo || null,
      siteOfAccident || null,
      landmark || null,
      incidentDateTime ? new Date(incidentDateTime) : null,
      injuriesSustained ? JSON.stringify(injuriesSustained) : null,
      injuryNature || 'SIMPLE',
      isDyingDeclaration ? 1 : 0,
      outcome || 'MANAGED_ER',
      referredHospital || null,
      doctorName,
      doctorRegNo || '76409',
      patientOrAttenderSignature || null,
      doctorSignature || null,
      bodyDiagramMarkers ? JSON.stringify(bodyDiagramMarkers) : null
    );

    const saved: any = await prisma.$queryRawUnsafe(`SELECT * FROM accident_registers WHERE id = ? LIMIT 1`, id);
    return NextResponse.json(saved[0] || { id, arNumber: generatedArNo }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating accident register record:', error);
    return NextResponse.json({ error: 'Failed to record accident case', details: error?.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
