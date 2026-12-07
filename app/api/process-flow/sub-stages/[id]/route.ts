import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { UpdateSubStageInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/sub-stages/[id]
 * Get a single sub-stage
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const subStage = await processFlowService.getSubStage(id);

    if (!subStage) {
      return NextResponse.json(
        {
          success: false,
          error: 'Sub-stage not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: subStage,
    });
  } catch (error: any) {
    console.error('Error fetching sub-stage:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch sub-stage',
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/process-flow/sub-stages/[id]
 * Update a sub-stage
 */
async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    const input: UpdateSubStageInput = {
      name: body.name,
    };

    const subStage = await processFlowService.updateSubStage(id, input);

    return NextResponse.json({
      success: true,
      data: subStage,
    });
  } catch (error: any) {
    console.error('Error updating sub-stage:', error);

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
        error: error?.message || 'Failed to update sub-stage',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/process-flow/sub-stages/[id]
 * Delete a sub-stage (cascade deletes tasks)
 */
async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    await processFlowService.deleteSubStage(id);

    return NextResponse.json({
      success: true,
      message: 'Sub-stage deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting sub-stage:', error);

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
        error: error?.message || 'Failed to delete sub-stage',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
