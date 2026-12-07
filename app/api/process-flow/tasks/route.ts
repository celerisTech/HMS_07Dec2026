import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { CreateTaskInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/tasks
 * List all tasks by sub-stage with pagination
 */
async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const subStageId = searchParams.get('subStageId');
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!subStageId) {
      return NextResponse.json(
        {
          success: false,
          error: 'subStageId query parameter is required',
        },
        { status: 400 }
      );
    }

    const result = await processFlowService.listTasksBySubStage(
      subStageId,
      page,
      limit,
      search || undefined
    );

    return NextResponse.json({
      success: true,
      data: result.data,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit),
      },
    });
  } catch (error: any) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch tasks',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/process-flow/tasks
 * Create a new task with all metadata
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validation
    const errors: Record<string, string[]> = {};

    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.name = ['Task name is required'];
    }

    if (!body.department || typeof body.department !== 'string' || !body.department.trim()) {
      errors.department = ['Department is required'];
    }

    if (!body.subStageId || typeof body.subStageId !== 'string') {
      errors.subStageId = ['Sub-stage ID is required'];
    }

    // Validate numeric fields
    if (body.employees !== undefined && (typeof body.employees !== 'number' || body.employees < 0)) {
      errors.employees = ['Employees must be a non-negative number'];
    }

    if (body.items !== undefined && (typeof body.items !== 'number' || body.items < 0)) {
      errors.items = ['Items must be a non-negative number'];
    }

    if (body.manpower !== undefined && (typeof body.manpower !== 'number' || body.manpower < 0)) {
      errors.manpower = ['Manpower must be a non-negative number'];
    }

    if (Object.keys(errors).length > 0) {
      return NextResponse.json(
        {
          success: false,
          errors,
        },
        { status: 400 }
      );
    }

    const input: CreateTaskInput = {
      name: body.name.trim(),
      department: body.department.trim(),
      employees: body.employees || 0,
      items: body.items || 0,
      manpower: body.manpower || 0,
      subStageId: body.subStageId,
    };

    const task = await processFlowService.createTask(input);

    return NextResponse.json({
      success: true,
      data: task,
    });
  } catch (error: any) {
    console.error('Error creating task:', error);

    if (error.message.includes('not found')) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to create task',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
