import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { cssdFilterSchema, cssdCreateSchema } from '@/lib/validations/infection-control';

export const dynamic = 'force-dynamic';

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = cssdFilterSchema.safeParse({
      machine: searchParams.get('machine') || undefined,
      status: searchParams.get('status') || undefined,
    });

    const machine = filterResult.success ? filterResult.data.machine : undefined;
    const status = filterResult.success ? filterResult.data.status : undefined;

    let query = 'SELECT * FROM cssd_sterilization_logs WHERE 1=1';
    const params: any[] = [];

    if (machine && machine !== 'ALL') {
      query += ' AND machine_name = ?';
      params.push(machine);
    }
    if (status && status !== 'ALL') {
      query += ' AND release_status = ?';
      params.push(status);
    }
    query += ' ORDER BY sterilization_date DESC, cycle_number DESC LIMIT 100';

    const logs = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    // Summary counts
    const statsQuery = `
      SELECT 
        COUNT(*) as totalCycles,
        SUM(CASE WHEN release_status = 'APPROVED' THEN 1 ELSE 0 END) as approvedCycles,
        SUM(CASE WHEN release_status = 'REJECTED' THEN 1 ELSE 0 END) as rejectedCycles,
        SUM(CASE WHEN biological_indicator = 'POSITIVE' THEN 1 ELSE 0 END) as failedBioTests
      FROM cssd_sterilization_logs
    `;
    const stats = await prisma.$queryRawUnsafe<any[]>(statsQuery);
    const summary = stats[0] ? {
      totalCycles: Number(stats[0].totalCycles) || 0,
      approvedCycles: Number(stats[0].approvedCycles) || 0,
      rejectedCycles: Number(stats[0].rejectedCycles) || 0,
      failedBioTests: Number(stats[0].failedBioTests) || 0
    } : { totalCycles: 0, approvedCycles: 0, rejectedCycles: 0, failedBioTests: 0 };

    return NextResponse.json({
      success: true,
      data: JSON.parse(JSON.stringify(logs, (_, v) => typeof v === 'bigint' ? Number(v) : v)),
      stats: summary
    });
  } catch (err: any) {
    console.error('Error fetching CSSD logs:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch CSSD logs' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = cssdCreateSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    // Auto-generate Cycle Number using parameterized query
    const countRes = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*) as count FROM cssd_sterilization_logs WHERE sterilization_date = ?`,
      data.sterilizationDate
    );
    const cycleSeq = (Number(countRes[0]?.count) || 0) + 1;
    const cycleNumber = `CYC-${data.sterilizationDate.replace(/-/g, '')}-${cycleSeq.toString().padStart(3, '0')}`;

    // Calculate Pack Expiry Date
    const sDate = new Date(data.sterilizationDate);
    sDate.setDate(sDate.getDate() + (Number(data.packExpiryDays) || 7));
    const packExpiryDate = sDate.toISOString().split('T')[0];

    const id = crypto.randomUUID();

    await prisma.$executeRawUnsafe(
      `INSERT INTO cssd_sterilization_logs (
        id, cycle_number, machine_name,
        sterilization_date, cycle_start_time, cycle_end_time,
        load_type, temperature_celsius, pressure_psi, hold_time_minutes,
        physical_indicator, chemical_indicator, biological_indicator,
        release_status, pack_expiry_date, operator_name, supervisor_name, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      cycleNumber,
      data.machineName,
      data.sterilizationDate,
      data.cycleStartTime || '09:00',
      data.cycleEndTime || '10:00',
      data.loadType,
      data.temperatureCelsius,
      data.pressurePsi,
      data.holdTimeMinutes,
      data.physicalIndicator,
      data.chemicalIndicator,
      data.biologicalIndicator,
      data.releaseStatus,
      packExpiryDate,
      data.operatorName,
      data.supervisorName || null,
      data.remarks || null
    );

    return NextResponse.json({
      success: true,
      message: 'Sterilization cycle logged and validated',
      id,
      cycleNumber,
      packExpiryDate
    });
  } catch (err: any) {
    console.error('Error logging CSSD cycle:', err);
    return NextResponse.json({ error: err.message || 'Failed to save CSSD cycle' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
