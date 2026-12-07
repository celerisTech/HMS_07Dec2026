import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { haiFilterSchema, haiCreateSchema } from '@/lib/validations/infection-control';

export const dynamic = 'force-dynamic';

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = haiFilterSchema.safeParse({
      ward: searchParams.get('ward') || undefined,
    });

    const ward = filterResult.success ? filterResult.data.ward : undefined;

    let query = 'SELECT * FROM hai_surveillance_logs WHERE 1=1';
    const params: any[] = [];

    if (ward && ward !== 'ALL') {
      query += ' AND ward = ?';
      params.push(ward);
    }
    query += ' ORDER BY surveillance_date DESC, created_at DESC LIMIT 100';

    const logs = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    // Calculate Device-Day Rates per 1000 device-days
    const totalsQuery = `
      SELECT 
        COALESCE(SUM(catheter_days), 0) as totalCatheterDays,
        COALESCE(SUM(cauti_infections), 0) as totalCautiCases,
        COALESCE(SUM(central_line_days), 0) as totalCentralLineDays,
        COALESCE(SUM(clabsi_infections), 0) as totalClabsiCases,
        COALESCE(SUM(ventilator_days), 0) as totalVentilatorDays,
        COALESCE(SUM(vap_infections), 0) as totalVapCases,
        COALESCE(SUM(surgical_cases), 0) as totalSurgicalCases,
        COALESCE(SUM(ssi_infections), 0) as totalSsiCases,
        COALESCE(SUM(hand_hygiene_audits), 0) as totalHHAudits,
        COALESCE(SUM(hand_hygiene_complied), 0) as totalHHComplied
      FROM hai_surveillance_logs
    `;
    const totals = await prisma.$queryRawUnsafe<any[]>(totalsQuery);
    const t = totals[0] || {};

    const catheterDays = Number(t.totalCatheterDays) || 0;
    const cautiCases = Number(t.totalCautiCases) || 0;
    const cautiRate = catheterDays > 0 ? ((cautiCases / catheterDays) * 1000).toFixed(2) : '0.00';

    const centralLineDays = Number(t.totalCentralLineDays) || 0;
    const clabsiCases = Number(t.totalClabsiCases) || 0;
    const clabsiRate = centralLineDays > 0 ? ((clabsiCases / centralLineDays) * 1000).toFixed(2) : '0.00';

    const ventilatorDays = Number(t.totalVentilatorDays) || 0;
    const vapCases = Number(t.totalVapCases) || 0;
    const vapRate = ventilatorDays > 0 ? ((vapCases / ventilatorDays) * 1000).toFixed(2) : '0.00';

    const surgicalCases = Number(t.totalSurgicalCases) || 0;
    const ssiCases = Number(t.totalSsiCases) || 0;
    const ssiRate = surgicalCases > 0 ? ((ssiCases / surgicalCases) * 100).toFixed(2) : '0.00';

    const hhAudits = Number(t.totalHHAudits) || 0;
    const hhComplied = Number(t.totalHHComplied) || 0;
    const hhComplianceRate = hhAudits > 0 ? Math.round((hhComplied / hhAudits) * 100) : 100;

    return NextResponse.json({
      success: true,
      data: logs,
      metrics: {
        catheterDays,
        cautiCases,
        cautiRate, // per 1000 device-days (Benchmark < 2.0)
        centralLineDays,
        clabsiCases,
        clabsiRate, // per 1000 device-days (Benchmark < 1.5)
        ventilatorDays,
        vapCases,
        vapRate, // per 1000 device-days (Benchmark < 5.0)
        surgicalCases,
        ssiCases,
        ssiRate, // percentage (Benchmark < 1.5%)
        hhAudits,
        hhComplied,
        hhComplianceRate // percentage (NABH target >= 90%)
      }
    });
  } catch (err: any) {
    console.error('Error fetching HAI surveillance logs:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch HAI surveillance' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = haiCreateSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const id = crypto.randomUUID();

    await prisma.$executeRawUnsafe(
      `INSERT INTO hai_surveillance_logs (
        id, surveillance_date, ward,
        catheter_days, cauti_infections,
        central_line_days, clabsi_infections,
        ventilator_days, vap_infections,
        surgical_cases, ssi_infections,
        hand_hygiene_audits, hand_hygiene_complied,
        pathogen_isolated, antibiotic_resistant_strain,
        auditor_name, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      data.surveillanceDate,
      data.ward,
      data.catheterDays,
      data.cautiInfections,
      data.centralLineDays,
      data.clabsiInfections,
      data.ventilatorDays,
      data.vapInfections,
      data.surgicalCases,
      data.ssiInfections,
      data.handHygieneAudits,
      data.handHygieneComplied,
      data.pathogenIsolated,
      data.antibioticResistantStrain,
      data.auditorName,
      data.remarks
    );

    return NextResponse.json({
      success: true,
      message: 'HAI surveillance record saved',
      id
    });
  } catch (err: any) {
    console.error('Error recording HAI surveillance:', err);
    return NextResponse.json({ error: err.message || 'Failed to save HAI surveillance' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
