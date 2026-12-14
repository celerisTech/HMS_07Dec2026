import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

async function _hms_PUT(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { wardName, wardType, dailyRoomCharge, dailyNursingCharge, dailyBioMedicalCharge, description } = body;

        const ward = await prisma.ward.update({
            where: { id: params.id },
            data: {
                wardName,
                wardType,
                dailyRoomCharge,
                description
            }
        });

        const nursingVal = parseFloat(String(dailyNursingCharge ?? 0)) || 0;
        const bioMedicalVal = parseFloat(String(dailyBioMedicalCharge ?? 0)) || 0;
        try {
            const existingRows = await prisma.$queryRawUnsafe<any[]>(
                `SELECT settingValue FROM hospital_settings WHERE settingKey = 'ward_charges_master' LIMIT 1`
            ).catch(() => [] as any[]);
            let currentMap: Record<string, any> = {};
            if (existingRows.length > 0 && existingRows[0]?.settingValue) {
                const raw = existingRows[0].settingValue;
                currentMap = typeof raw === 'string' ? JSON.parse(raw) : raw;
            }
            currentMap[ward.id] = {
                dailyNursingCharge: nursingVal,
                dailyBioMedicalCharge: bioMedicalVal,
            };
            await prisma.$executeRawUnsafe(
                `INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
                 VALUES ('ward_charges_master', ?, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP`,
                JSON.stringify(currentMap)
            );
        } catch (e) {
            console.warn('Could not update ward_charges_master:', e);
        }

        serverCache.invalidatePrefix('wards:');

        return NextResponse.json({
            ...ward,
            dailyNursingCharge: nursingVal,
            dailyBioMedicalCharge: bioMedicalVal,
        });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to update ward' }, { status: 500 });
    }
}

async function _hms_DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        await prisma.ward.delete({
            where: { id: params.id }
        });
        serverCache.invalidatePrefix('wards:');
        return NextResponse.json({ message: 'Ward deleted successfully' });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to delete ward' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT', 'FRONT_DESK', 'RECEPTIONIST']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
