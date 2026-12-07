import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { UpdateStageInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/stages/[id]
 * Get a single stage
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const stage = await processFlowService.getStage(id);

    if (!stage) {
      return NextResponse.json(
        {
          success: false,
          error: 'Stage not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: stage,
    });
  } catch (error: any) {
    console.error('Error fetching stage:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch stage',
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/process-flow/stages/[id]
 * Update a stage
 */
async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    const input: UpdateStageInput = {
      name: body.name,
    };

    const stage = await processFlowService.updateStage(id, input);

    return NextResponse.json({
      success: true,
      data: stage,
    });
  } catch (error: any) {
    console.error('Error updating stage:', error);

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
        error: error?.message || 'Failed to update stage',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/process-flow/stages/[id]
 * Delete a stage (cascade deletes substages and tasks)
 */
async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    await processFlowService.deleteStage(id);

    return NextResponse.json({
      success: true,
      message: 'Stage deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting stage:', error);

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
        error: error?.message || 'Failed to delete stage',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
