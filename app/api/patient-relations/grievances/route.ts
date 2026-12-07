import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import {
  grievanceFilterSchema,
  grievanceCreateSchema,
  grievancePatchSchema
} from '@/lib/validations/governance';

export const dynamic = 'force-dynamic';

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = grievanceFilterSchema.safeParse({
      status: searchParams.get('status') || undefined,
      category: searchParams.get('category') || undefined,
      severity: searchParams.get('severity') || undefined,
    });

    const status = filterResult.success ? filterResult.data.status : undefined;
    const category = filterResult.success ? filterResult.data.category : undefined;
    const severity = filterResult.success ? filterResult.data.severity : undefined;

    let query = 'SELECT * FROM patient_grievances WHERE 1=1';
    const params: any[] = [];

    if (status && status !== 'ALL') {
      query += ' AND status = ?';
      params.push(status);
    }
    if (category && category !== 'ALL') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (severity && severity !== 'ALL') {
      query += ' AND severity = ?';
      params.push(severity);
    }

    query += ' ORDER BY created_at DESC LIMIT 100';

    const tickets = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    // Summary counts
    const statsQuery = `
      SELECT 
        COUNT(*) as totalTickets,
        SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END) as openTickets,
        SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END) as inProgressTickets,
        SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END) as resolvedTickets,
        SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END) as closedTickets
      FROM patient_grievances
    `;
    const stats = await prisma.$queryRawUnsafe<any[]>(statsQuery);
    const summary = stats[0] ? {
      totalTickets: Number(stats[0].totalTickets) || 0,
      openTickets: Number(stats[0].openTickets) || 0,
      inProgressTickets: Number(stats[0].inProgressTickets) || 0,
      resolvedTickets: Number(stats[0].resolvedTickets) || 0,
      closedTickets: Number(stats[0].closedTickets) || 0
    } : { totalTickets: 0, openTickets: 0, inProgressTickets: 0, resolvedTickets: 0, closedTickets: 0 };

    return NextResponse.json({
      success: true,
      data: JSON.parse(JSON.stringify(tickets, (_, v) => typeof v === 'bigint' ? Number(v) : v)),
      stats: summary
    });
  } catch (err: any) {
    console.error('Error fetching grievances:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch grievances' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = grievanceCreateSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parseResult.data;

    // Auto-generate ticket number GRV-YYYY-XXXX using parameterized query
    const year = new Date().getFullYear();
    const prefix = `GRV-${year}-%`;
    const countRes = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*) as count FROM patient_grievances WHERE ticket_number LIKE ?`,
      prefix
    );
    const seq = (Number(countRes[0]?.count) || 0) + 1;
    const ticketNumber = `GRV-${year}-${seq.toString().padStart(4, '0')}`;

    // NABH 72-hour SLA resolution target
    const slaDueDate = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const id = crypto.randomUUID();
    const displayName = body.isAnonymous ? 'Anonymous Complainant' : (body.patientName || 'Visitor / Patient');

    await prisma.$executeRawUnsafe(
      `INSERT INTO patient_grievances (
        id, ticket_number, patient_id, patient_name,
        contact_number, department, category, severity,
        is_anonymous, incident_details, assigned_officer,
        sla_due_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')`,
      id,
      ticketNumber,
      body.patientId || null,
      displayName,
      body.contactNumber || null,
      body.department,
      body.category,
      body.severity,
      body.isAnonymous ? 1 : 0,
      body.incidentDetails,
      body.assignedOfficer,
      slaDueDate
    );

    return NextResponse.json({
      success: true,
      message: 'Grievance ticket registered',
      id,
      ticketNumber,
      slaDueDate: slaDueDate.toISOString()
    });
  } catch (err: any) {
    console.error('Error logging grievance:', err);
    return NextResponse.json({ error: err.message || 'Failed to save grievance' }, { status: 500 });
  }
}

async function _hms_PATCH(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parseResult = grievancePatchSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const body = parseResult.data;
    const isResolved = body.status === 'RESOLVED' || body.status === 'CLOSED';
    const resolvedAt = isResolved ? new Date() : null;

    await prisma.$executeRawUnsafe(
      `UPDATE patient_grievances
       SET status = ?,
           resolution_summary = ?,
           patient_feedback = ?,
           resolved_at = ?
       WHERE id = ?`,
      body.status,
      body.resolutionSummary || null,
      body.patientFeedback || null,
      resolvedAt,
      body.id
    );

    return NextResponse.json({ success: true, message: 'Grievance ticket updated' });
  } catch (err: any) {
    console.error('Error updating grievance:', err);
    return NextResponse.json({ error: err.message || 'Failed to update grievance' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
