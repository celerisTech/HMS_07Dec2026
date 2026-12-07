import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { UpdateProcessInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/processes/[id]
 * Get a single process
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const process = await processFlowService.getProcess(id);

    if (!process) {
      return NextResponse.json(
        {
          success: false,
          error: 'Process not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: process,
    });
  } catch (error: any) {
    console.error('Error fetching process:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch process',
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/process-flow/processes/[id]
 * Update a process
 */
async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    const input: UpdateProcessInput = {
      name: body.name,
      description: body.description,
    };

    const process = await processFlowService.updateProcess(id, input);

    return NextResponse.json({
      success: true,
      data: process,
    });
  } catch (error: any) {
    console.error('Error updating process:', error);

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
        error: error?.message || 'Failed to update process',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/process-flow/processes/[id]
 * Delete a process
 */
async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    await processFlowService.deleteProcess(id);

    return NextResponse.json({
      success: true,
      message: 'Process deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting process:', error);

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
        error: error?.message || 'Failed to delete process',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
