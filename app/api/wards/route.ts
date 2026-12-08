import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

function invalidateWardsCache() {
  serverCache.invalidatePrefix('wards:');
}

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceFresh = searchParams.get('fresh') === 'true';

    const enrichedWards = await serverCache.getOrSet(
      'wards:all',
      async () => {
        const [wards, chargeRows] = await Promise.all([
          prisma.ward.findMany({
            include: {
              rooms: {
                include: {
                  beds: {
                    include: {
                      assets: true
                    }
                  }
                }
              }
            },
            orderBy: {
              createdAt: 'desc'
            }
          }),
          prisma.$queryRawUnsafe(
            `SELECT settingValue FROM hospital_settings WHERE settingKey = 'ward_charges_master' LIMIT 1`
          ).catch(() => [] as any[])
        ]);

        let wardChargesMap: Record<string, { dailyNursingCharge?: number; dailyBioMedicalCharge?: number }> = {};
        try {
          if (Array.isArray(chargeRows) && chargeRows.length > 0 && chargeRows[0]?.settingValue) {
            const raw = chargeRows[0].settingValue;
            wardChargesMap = typeof raw === 'string' ? JSON.parse(raw) : raw;
          }
        } catch {}

        const result = wards.map((w: any) => ({
          ...w,
          dailyNursingCharge: wardChargesMap[w.id]?.dailyNursingCharge ?? 0,
          dailyBioMedicalCharge: wardChargesMap[w.id]?.dailyBioMedicalCharge ?? 0,
        }));
        return result;
      },
      { freshTtlMs: 60_000, staleTtlMs: 300_000, forceFresh }
    );

    return NextResponse.json(enrichedWards);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch wards' }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { wardName, wardType, dailyRoomCharge, dailyNursingCharge, dailyBioMedicalCharge, description } = body;

    const ward = await prisma.ward.create({
      data: {
        wardName,
        wardType,
        dailyRoomCharge,
        description
      }
    });

    const nursingVal = parseFloat(String(dailyNursingCharge ?? 0)) || 0;
    const bioMedicalVal = parseFloat(String(dailyBioMedicalCharge ?? 0)) || 0;
    if (nursingVal > 0 || bioMedicalVal > 0) {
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
        console.warn('Could not save ward_charges_master:', e);
      }
    }

    invalidateWardsCache();

    return NextResponse.json({
      ...ward,
      dailyNursingCharge: nursingVal,
      dailyBioMedicalCharge: bioMedicalVal,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create ward' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
