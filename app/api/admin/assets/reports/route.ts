import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import prisma from "@/lib/prisma";
import { serverCache } from "@/lib/services/server-cache.service";

async function _hms_GET(request: Request) {
  try {
    const user = (request as AuthenticatedRequest).user;
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');
    const forceFresh = searchParams.get('fresh') === 'true';

    const cacheKey = `master:assets:reports:${departmentId || 'all'}:${status || 'default'}`;

    const report = await serverCache.getOrSet(cacheKey, async () => {
      const whereClause: any = {};
      if (departmentId) whereClause.departmentId = departmentId;
      if (status) {
        whereClause.status = status;
      } else {
        whereClause.status = { not: 'DISPOSED' };
      }

      const assets = await prisma.asset.findMany({
        where: whereClause,
        select: {
          id: true,
          assetCode: true,
          name: true,
          status: true,
          purchaseCost: true,
          departmentId: true,
          location: true,
          warrantyExpiryDate: true,
          amcExpiryDate: true,
          department: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
        },
        orderBy: { departmentId: 'asc' },
        take: 1000,
      });

      const grouped = assets.reduce((acc: Record<string, any>, asset: any) => {
        const depName = asset.department?.name || 'Unassigned';
        if (!acc[depName]) {
          acc[depName] = {
            departmentName: depName,
            totalAssets: 0,
            totalValue: 0,
            activeAssets: 0,
            maintenanceAssets: 0,
            assets: []
          };
        }
        acc[depName].totalAssets++;
        acc[depName].totalValue += Number(asset.purchaseCost) || 0;
        if (asset.status === 'ACTIVE') acc[depName].activeAssets++;
        if (asset.status === 'IN_MAINTENANCE') acc[depName].maintenanceAssets++;
        acc[depName].assets.push(asset);
        return acc;
      }, {});

      return Object.values(grouped);
    }, { freshTtlMs: 30_000, staleTtlMs: 180_000, forceFresh });

    return NextResponse.json(report);
  } catch (error: any) {
    console.error("Error generating report:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
