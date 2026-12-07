import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { patientWorkflowService } from '@/lib/services/patientWorkflowService';

/**
 * POST /api/patient-workflow/enroll
 * Enroll a patient in a process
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

    const enrollment = await patientWorkflowService.enrollPatientInProcess(
      patientId,
      processId
    );

    return NextResponse.json({
      success: true,
      data: enrollment,
    });
  } catch (error: any) {
    console.error('Error enrolling patient:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to enroll patient',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
