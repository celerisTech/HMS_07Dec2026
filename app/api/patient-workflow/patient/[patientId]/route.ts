import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { patientWorkflowService } from '@/lib/services/patientWorkflowService';

/**
 * GET /api/patient-workflow/patient/[patientId]
 * Get all processes for a patient
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { patientId: string } }
) {
  try {
    const { patientId } = params;

    const processes = await patientWorkflowService.getPatientProcesses(patientId);

    return NextResponse.json({
      success: true,
      data: processes,
    });
  } catch (error: any) {
    console.error('Error fetching patient processes:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch processes',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
