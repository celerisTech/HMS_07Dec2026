import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { processFlowService } from '@/lib/services/processFlowService';

/**
 * GET /api/process-flow/processes/[id]/hierarchy
 * Get a process with full nested hierarchy and computed totals
 */
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const processWithHierarchy = await processFlowService.getProcessWithHierarchy(id);

    return NextResponse.json({
      success: true,
      data: processWithHierarchy,
    });
  } catch (error: any) {
    console.error('Error fetching process hierarchy:', error);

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
        error: error?.message || 'Failed to fetch process hierarchy',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
