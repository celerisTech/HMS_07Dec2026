import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { committeeMinutesFilterSchema } from '@/lib/validations/governance';

export const dynamic = 'force-dynamic';

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = committeeMinutesFilterSchema.safeParse({
      committee: searchParams.get('committee') || undefined,
    });

    const committee = filterResult.success ? filterResult.data.committee : undefined;

    let query = 'SELECT * FROM committee_meeting_minutes WHERE 1=1';
    const params: any[] = [];

    if (committee && committee !== 'ALL') {
      query += ' AND committee_name = ?';
      params.push(committee);
    }
    query += ' ORDER BY meeting_date DESC, created_at DESC';

    const records = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    return NextResponse.json({
      success: true,
      data: records
    });
  } catch (err: any) {
    console.error('Error fetching committee minutes:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch committee minutes' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      committeeName,
      meetingDate,
      chairperson,
      attendees,
      agenda,
      discussionNotes,
      actionItems = [],
      createdBy = 'Admin Staff'
    } = body;

    if (!committeeName || !meetingDate || !chairperson || !agenda) {
      return NextResponse.json({ error: 'Committee name, meeting date, chairperson, and agenda are required' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    const countRes = await prisma.$queryRawUnsafe<any[]>(
      `SELECT COUNT(*) as count FROM committee_meeting_minutes WHERE committee_name = ?`,
      committeeName
    );
    const seq = (Number(countRes[0]?.count) || 0) + 1;
    const prefix = committeeName.split(' ').map((w: string) => w[0]).join('').slice(0, 4);
    const meetingCode = `${prefix}-${new Date(meetingDate).getFullYear()}-M${seq}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO committee_meeting_minutes (
        id, meeting_code, committee_name, meeting_date,
        chairperson, attendees, agenda, discussion_notes,
        action_items, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      meetingCode,
      committeeName,
      meetingDate,
      chairperson,
      typeof attendees === 'string' ? attendees : JSON.stringify(attendees),
      agenda,
      discussionNotes || null,
      typeof actionItems === 'string' ? actionItems : JSON.stringify(actionItems),
      createdBy
    );

    return NextResponse.json({
      success: true,
      message: 'Committee meeting minutes & ATR recorded',
      id,
      meetingCode
    });
  } catch (err: any) {
    console.error('Error saving committee minutes:', err);
    return NextResponse.json({ error: err.message || 'Failed to save committee minutes' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
