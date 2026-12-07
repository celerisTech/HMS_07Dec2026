import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { bmwFilterSchema } from '@/lib/validations/infection-control';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const bmwCreateBodySchema = z.object({
  logDate: z.string().regex(dateRegex, 'Invalid date format (expected YYYY-MM-DD)'),
  shift: z.string().trim().max(50).optional().default('MORNING'),
  department: z.string().trim().min(1, 'Department is required').max(100),
  yellowWeight: z.coerce.number().nonnegative().optional().default(0),
  yellowBags: z.coerce.number().int().nonnegative().optional().default(0),
  redWeight: z.coerce.number().nonnegative().optional().default(0),
  redBags: z.coerce.number().int().nonnegative().optional().default(0),
  whiteWeight: z.coerce.number().nonnegative().optional().default(0),
  whiteBags: z.coerce.number().int().nonnegative().optional().default(0),
  blueWeight: z.coerce.number().nonnegative().optional().default(0),
  blueBags: z.coerce.number().int().nonnegative().optional().default(0),
  disposalAgency: z.string().trim().max(100).optional().default('GJ Multiclave CPCB Approved'),
  vehicleNumber: z.string().trim().max(50).optional().default(''),
  recordedBy: z.string().trim().max(100).optional().default('Infection Control Staff'),
  remarks: z.string().trim().max(1000).optional().default(''),
});

const bmwPatchBodySchema = z.object({
  id: z.string().min(1, 'Log ID is required'),
  handoverStatus: z.enum(['HANDED_OVER', 'PENDING', 'STORED_CENTRAL', 'PENDING_PICKUP']),
  agencySignature: z.string().trim().max(255).optional().default(''),
  vehicleNumber: z.string().trim().max(50).optional().default(''),
});

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = bmwFilterSchema.safeParse({
      date: searchParams.get('date') || undefined,
      department: searchParams.get('department') || undefined,
      status: searchParams.get('status') || undefined,
    });

    const date = filterResult.success ? filterResult.data.date : undefined;
    const department = filterResult.success ? filterResult.data.department : undefined;
    const status = filterResult.success ? filterResult.data.status : undefined;

    let query = 'SELECT * FROM bmw_waste_logs WHERE 1=1';
    const params: any[] = [];

    if (date) {
      query += ' AND log_date = ?';
      params.push(date);
    }
    if (department && department !== 'ALL') {
      query += ' AND department = ?';
      params.push(department);
    }
    if (status && status !== 'ALL') {
      query += ' AND handover_status = ?';
      params.push(status);
    }

    query += ' ORDER BY log_date DESC, created_at DESC LIMIT 100';

    const logs = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    // Calculate aggregated statistics for today/month
    const statsQuery = `
      SELECT 
        COALESCE(SUM(yellow_weight_kg), 0) as yellowTotal,
        COALESCE(SUM(red_weight_kg), 0) as redTotal,
        COALESCE(SUM(white_weight_kg), 0) as whiteTotal,
        COALESCE(SUM(blue_weight_kg), 0) as blueTotal,
        COALESCE(SUM(total_weight_kg), 0) as grandTotal,
        COUNT(*) as totalLogs
      FROM bmw_waste_logs
    `;
    const stats = await prisma.$queryRawUnsafe<any[]>(statsQuery);
    const summary = stats[0] ? {
      yellowTotal: Number(stats[0].yellowTotal) || 0,
      redTotal: Number(stats[0].redTotal) || 0,
      whiteTotal: Number(stats[0].whiteTotal) || 0,
      blueTotal: Number(stats[0].blueTotal) || 0,
      grandTotal: Number(stats[0].grandTotal) || 0,
      totalLogs: Number(stats[0].totalLogs) || 0
    } : {
      yellowTotal: 0,
      redTotal: 0,
      whiteTotal: 0,
      blueTotal: 0,
      grandTotal: 0,
      totalLogs: 0
    };

    return NextResponse.json({
      success: true,
      data: JSON.parse(JSON.stringify(logs, (_, v) => typeof v === 'bigint' ? Number(v) : v)),
      summary
    });
  } catch (err: any) {
    console.error('Error fetching BMW logs:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch BMW logs' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = bmwCreateBodySchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const yW = data.yellowWeight;
    const rW = data.redWeight;
    const wW = data.whiteWeight;
    const bW = data.blueWeight;
    const totalW = yW + rW + wW + bW;

    const id = crypto.randomUUID();
    const barcodeBatch = `BMW-${new Date(data.logDate).getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO bmw_waste_logs (
        id, log_date, shift, department,
        yellow_weight_kg, yellow_bags_count,
        red_weight_kg, red_bags_count,
        white_weight_kg, white_bags_count,
        blue_weight_kg, blue_bags_count,
        total_weight_kg, barcode_batch,
        disposal_agency, vehicle_number,
        handover_status, recorded_by, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      id,
      data.logDate,
      data.shift,
      data.department,
      yW,
      data.yellowBags,
      rW,
      data.redBags,
      wW,
      data.whiteBags,
      bW,
      data.blueBags,
      totalW,
      barcodeBatch,
      data.disposalAgency,
      data.vehicleNumber,
      data.recordedBy,
      data.remarks
    );

    return NextResponse.json({
      success: true,
      message: 'Biomedical waste log recorded successfully',
      id,
      barcodeBatch
    });
  } catch (err: any) {
    console.error('Error creating BMW log:', err);
    return NextResponse.json({ error: err.message || 'Failed to save BMW log' }, { status: 500 });
  }
}

async function _hms_PATCH(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = bmwPatchBodySchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parseResult.data;
    const handedOverAt = data.handoverStatus === 'HANDED_OVER' ? new Date() : null;

    await prisma.$executeRawUnsafe(
      `UPDATE bmw_waste_logs
       SET handover_status = ?,
           agency_signature = ?,
           vehicle_number = ?,
           handed_over_at = ?
       WHERE id = ?`,
      data.handoverStatus,
      data.agencySignature,
      data.vehicleNumber,
      handedOverAt,
      data.id
    );

    return NextResponse.json({ success: true, message: 'Handover status updated' });
  } catch (err: any) {
    console.error('Error updating BMW handover:', err);
    return NextResponse.json({ error: err.message || 'Failed to update handover' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE']);
