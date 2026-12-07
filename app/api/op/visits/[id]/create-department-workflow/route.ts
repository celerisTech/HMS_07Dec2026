import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { opDepartmentWorkflowService } from '@/lib/services/opDepartmentWorkflow.service';

/**
 * POST /api/op/visits/:id/create-department-workflow
 * Creates a dynamic workflow process based on selected departments
 * Each department becomes a stage with substages and tasks
 *
 * Request body:
 * {
 *   "patientId": "patient-uuid",
 *   "departments": ["Diagnostics", "Refraction", "Pharmacy"]
 *   "patientName": "John Doe" (optional, for display)
 *   "doctorName": "Dr. Smith" (optional, for display)
 * }
 *
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "processId": "process-uuid",
 *     "processName": "OP Consultation - John Doe",
 *     "stageCount": 3,
 *     "enrollmentId": "enrollment-uuid"
 *   }
 * }
 */
async function _hms_POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const opVisitId = params.id;

    if (!opVisitId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Visit ID is required in URL',
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    const {
      patientId,
      departments,
      patientName,
      doctorName,
    } = body;

    if (!patientId) {
      return NextResponse.json(
        {
          success: false,
          error: 'patientId is required',
        },
        { status: 400 }
      );
    }

    if (!departments || !Array.isArray(departments) || departments.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'departments array is required and must not be empty',
        },
        { status: 400 }
      );
    }

    // Create the department workflow
    const result = await opDepartmentWorkflowService.createDepartmentWorkflow({
      patientId,
      opVisitId,
      departments,
      patientName,
      doctorName,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: result.message,
        data: result.data,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error creating department workflow:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to create department workflow',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/op/visits/:id/available-departments
 * Get list of available departments that can be selected
 */
async function _hms_GET(req: NextRequest) {
  try {
    const departments = await opDepartmentWorkflowService.getAvailableDepartments();

    return NextResponse.json(
      {
        success: true,
        data: departments,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error fetching available departments:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch available departments',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
