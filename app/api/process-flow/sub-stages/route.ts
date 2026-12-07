import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { CreateSubStageInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/sub-stages
 * List all sub-stages by stage with pagination
 */
async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const stageId = searchParams.get('stageId');
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!stageId) {
      return NextResponse.json(
        {
          success: false,
          error: 'stageId query parameter is required',
        },
        { status: 400 }
      );
    }

    const result = await processFlowService.listSubStagesByStage(
      stageId,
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
    console.error('Error fetching sub-stages:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch sub-stages',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/process-flow/sub-stages
 * Create a new sub-stage
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validation
    const errors: Record<string, string[]> = {};

    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.name = ['Sub-stage name is required'];
    }

    if (!body.stageId || typeof body.stageId !== 'string') {
      errors.stageId = ['Stage ID is required'];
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

    const input: CreateSubStageInput = {
      name: body.name.trim(),
      stageId: body.stageId,
    };

    const subStage = await processFlowService.createSubStage(input);

    return NextResponse.json({
      success: true,
      data: subStage,
    });
  } catch (error: any) {
    console.error('Error creating sub-stage:', error);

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
        error: error?.message || 'Failed to create sub-stage',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
