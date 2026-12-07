import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';
import { CreateProcessInput } from '@/types/processFlow';

/**
 * GET /api/process-flow/processes
 * List all processes with pagination and search
 */
async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    const result = await processFlowService.listProcesses(page, limit, search || undefined);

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
    console.error('Error fetching processes:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to fetch processes',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/process-flow/processes
 * Create a new process
 */
async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validation
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return NextResponse.json(
        {
          success: false,
          errors: { name: ['Process name is required'] },
        },
        { status: 400 }
      );
    }

    const input: CreateProcessInput = {
      name: body.name.trim(),
      description: body.description?.trim(),
    };

    const process = await processFlowService.createProcess(input);

    return NextResponse.json({
      success: true,
      data: process,
    });
  } catch (error: any) {
    console.error('Error creating process:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to create process',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']);
