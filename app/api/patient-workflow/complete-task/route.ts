import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { patientWorkflowService } from '@/lib/services/patientWorkflowService';

/**
 * POST /api/patient-workflow/complete-task
 * Mark a task as complete for a patient
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { patientId, taskId, completedBy, notes } = body;

    if (!patientId || !taskId) {
      return NextResponse.json(
        {
          success: false,
          errors: {
            patientId: patientId ? undefined : 'Patient ID required',
            taskId: taskId ? undefined : 'Task ID required',
          },
        },
        { status: 400 }
      );
    }

    const completion = await patientWorkflowService.completeTask(
      patientId,
      taskId,
      completedBy,
      notes
    );

    return NextResponse.json({
      success: true,
      data: completion,
    });
  } catch (error: any) {
    console.error('Error completing task:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to complete task',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/patient-workflow/complete-task
 * Get completed tasks for a patient in a substage
 */
async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const patientId = searchParams.get('patientId');
    const substageId = searchParams.get('substageId');

    if (!patientId || !substageId) {
      return NextResponse.json(
        {
          success: false,
          error: 'patientId and substageId required',
        },
        { status: 400 }
      );
    }

    const completions = await patientWorkflowService.getCompletedTasksInSubstage(
      patientId,
      substageId
    );

    return NextResponse.json({
      success: true,
      data: completions,
    });
  } catch (error: any) {
    console.error('Error fetching completed tasks:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch completed tasks',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
