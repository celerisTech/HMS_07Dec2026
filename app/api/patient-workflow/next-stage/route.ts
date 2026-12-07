import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { patientWorkflowService } from '@/lib/services/patientWorkflowService';

/**
 * POST /api/patient-workflow/next-stage
 * Move patient to next stage
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { patientId, processId } = body;

    if (!patientId || !processId) {
      return NextResponse.json(
        {
          success: false,
          errors: {
            patientId: patientId ? undefined : 'Patient ID required',
            processId: processId ? undefined : 'Process ID required',
          },
        },
        { status: 400 }
      );
    }

    const updated = await patientWorkflowService.moveToNextStage(
      patientId,
      processId
    );

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    console.error('Error moving to next stage:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to move to next stage',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
