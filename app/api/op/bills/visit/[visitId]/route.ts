import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET billing items for a specific OP visit
async function _hms_GET(
    request: NextRequest,
    { params }: { params: { visitId: string } }
) {
    try {
        const { visitId } = params;

        // Fetch billing items using raw SQL
        const billingItems = await prisma.$queryRaw<any[]>`
      SELECT * FROM op_billing_items
      WHERE opVisitId = ${visitId}
      ORDER BY createdAt ASC
    `;

        // Calculate total
        const total = billingItems.reduce((sum: number, item: any) => {
            return sum + parseFloat(item.amount.toString());
        }, 0);

        return NextResponse.json({
            success: true,
            data: {
                items: billingItems,
                total,
            },
        });
    } catch (error: any) {
        console.error('Error fetching billing items:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch billing items',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
