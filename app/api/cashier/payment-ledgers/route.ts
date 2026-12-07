import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import { getPaymentLedgers } from '@/lib/services/billing-ledger.service';

export const dynamic = 'force-dynamic';

async function _hms_GET() {
    try {
        const ledgers = await getPaymentLedgers();
        return NextResponse.json({
            success: true,
            ledgers
        });
    } catch (error: any) {
        console.error('Failed to get payment ledgers:', error);
        return NextResponse.json({
            success: false,
            error: error?.message || 'Failed to fetch payment ledgers'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
