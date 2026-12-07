import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { policyFilterSchema } from '@/lib/validations/governance';

export const dynamic = 'force-dynamic';

async function _hms_GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filterResult = policyFilterSchema.safeParse({
      chapter: searchParams.get('chapter') || undefined,
      department: searchParams.get('department') || undefined,
      search: searchParams.get('search') || undefined,
    });

    const chapter = filterResult.success ? filterResult.data.chapter : undefined;
    const department = filterResult.success ? filterResult.data.department : undefined;
    const search = filterResult.success ? filterResult.data.search : undefined;

    let query = 'SELECT * FROM hospital_policies WHERE 1=1';
    const params: any[] = [];

    if (chapter && chapter !== 'ALL') {
      query += ' AND chapter = ?';
      params.push(chapter);
    }
    if (department && department !== 'ALL') {
      query += ' AND department = ?';
      params.push(department);
    }
    if (search) {
      query += ' AND (title LIKE ? OR policy_code LIKE ? OR summary_content LIKE ?)';
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    query += ' ORDER BY chapter ASC, policy_code ASC';

    const policies = await prisma.$queryRawUnsafe<any[]>(query, ...params);

    return NextResponse.json({
      success: true,
      data: policies,
      totalCount: policies.length
    });
  } catch (err: any) {
    console.error('Error fetching policies:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch policies' }, { status: 500 });
  }
}

async function _hms_POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      policyCode,
      title,
      chapter,
      department,
      version = 'v1.0',
      effectiveDate,
      reviewDueDate,
      approvedBy,
      summaryContent
    } = body;

    if (!policyCode || !title || !chapter || !effectiveDate || !summaryContent) {
      return NextResponse.json({ error: 'Policy code, title, chapter, effective date, and summary are required' }, { status: 400 });
    }

    const id = crypto.randomUUID();

    await prisma.$executeRawUnsafe(
      `INSERT INTO hospital_policies (
        id, policy_code, title, chapter, department,
        version, effective_date, review_due_date, status,
        approved_by, summary_content
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      id,
      String(policyCode).trim(),
      String(title).trim(),
      String(chapter).trim(),
      String(department || 'Hospital-wide').trim(),
      String(version || 'v1.0').trim(),
      String(effectiveDate).trim(),
      String(reviewDueDate || effectiveDate).trim(),
      String(approvedBy || 'Medical Superintendent').trim(),
      String(summaryContent).trim()
    );

    return NextResponse.json({
      success: true,
      message: 'Policy / SOP registered successfully',
      id
    });
  } catch (err: any) {
    console.error('Error registering policy:', err);
    return NextResponse.json({ error: err.message || 'Failed to save policy' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE']);
