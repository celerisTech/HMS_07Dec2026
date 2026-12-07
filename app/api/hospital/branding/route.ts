import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { getDynamicHospitalBranding } from '@/lib/services/hospital-info.service';
import { prisma } from '@/lib/prisma';
import { masterCache } from '@/lib/master-cache';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
    try {
        const branding = await masterCache.getOrFetch('hospital_branding', () => getDynamicHospitalBranding(), 60000);
        return NextResponse.json({
            success: true,
            data: branding
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message || 'Failed to fetch hospital branding'
        }, { status: 500 });
    }
}

async function _hms_PUT(req: NextRequest) {
    try {
        const body = await req.json();
        
        await prisma.$executeRawUnsafe(`
            INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
            VALUES ('hospital_branding', ?, CURRENT_TIMESTAMP)
            ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP
        `, JSON.stringify(body));

        masterCache.invalidate('hospital_branding');

        return NextResponse.json({
            success: true,
            data: body
        });
    } catch (error: any) {
        return NextResponse.json({
            success: false,
            error: error.message || 'Failed to update hospital branding'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PUT = withAuth(_hms_PUT, ['ADMIN']);
