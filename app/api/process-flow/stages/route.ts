import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { CreateStageInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/stages
 * List all stages by process with pagination
 */
async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const processId = searchParams.get('processId');
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!processId) {
      return NextResponse.json(
        {
          success: false,
          error: 'processId query parameter is required',
        },
        { status: 400 }
      );
    }

    const result = await processFlowService.listStagesByProcess(
      processId,
      page,
      limit,
      search || undefined
    );

    return NextResponse.json({
      success: true,
      data: result.data,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit),
      },
    });
  } catch (error: any) {
    console.error('Error fetching stages:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch stages',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/process-flow/stages
 * Create a new stage
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validation
    const errors: Record<string, string[]> = {};

    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.name = ['Stage name is required'];
    }

    if (!body.processId || typeof body.processId !== 'string') {
      errors.processId = ['Process ID is required'];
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

    const input: CreateStageInput = {
      name: body.name.trim(),
      processId: body.processId,
    };

    const stage = await processFlowService.createStage(input);

    return NextResponse.json({
      success: true,
      data: stage,
    });
  } catch (error: any) {
    console.error('Error creating stage:', error);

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
        error: error?.message || 'Failed to create stage',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
