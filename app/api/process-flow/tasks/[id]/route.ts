import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { UpdateTaskInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/tasks/[id]
 * Get a single task
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const task = await processFlowService.getTask(id);

    if (!task) {
      return NextResponse.json(
        {
          success: false,
          error: 'Task not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: task,
    });
  } catch (error: any) {
    console.error('Error fetching task:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch task',
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/process-flow/tasks/[id]
 * Update a task
 */
async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    // Validation
    const errors: Record<string, string[]> = {};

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

    const input: UpdateTaskInput = {
      name: body.name,
      department: body.department,
      employees: body.employees,
      items: body.items,
      manpower: body.manpower,
    };

    const task = await processFlowService.updateTask(id, input);

    return NextResponse.json({
      success: true,
      data: task,
    });
  } catch (error: any) {
    console.error('Error updating task:', error);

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
        error: error?.message || 'Failed to update task',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/process-flow/tasks/[id]
 * Delete a task
 */
async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    await processFlowService.deleteTask(id);

    return NextResponse.json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting task:', error);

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
        error: error?.message || 'Failed to delete task',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
