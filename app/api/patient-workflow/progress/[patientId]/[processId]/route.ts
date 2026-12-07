import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { patientWorkflowService } from '@/lib/services/patientWorkflowService';

/**
 * GET /api/patient-workflow/progress/[patientId]/[processId]
 * Get patient's progress in a process
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { patientId: string; processId: string } }
) {
  try {
    const { patientId, processId } = params;

    const progress = await patientWorkflowService.getPatientProgress(
      patientId,
      processId
    );

    return NextResponse.json({
      success: true,
      data: progress,
    });
  } catch (error: any) {
    console.error('Error fetching progress:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch progress',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
