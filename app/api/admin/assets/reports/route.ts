import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { PrismaClient } from "prisma-client-custom";

import { getSession } from "@/lib/session";

const prisma = new PrismaClient();

async function _hms_GET(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');

    let whereClause: any = {};
    if (departmentId) whereClause.departmentId = departmentId;
    if (status) {
      whereClause.status = status;
    } else {
      whereClause.status = { not: 'DISPOSED' }; // Exclude disposed assets from default reports
    }

    const assets = await prisma.asset.findMany({
      where: whereClause,
      include: {
        department: true,
        category: true,
      },
      orderBy: { departmentId: 'asc' }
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

    return NextResponse.json(Object.values(grouped));
  } catch (error: any) {
    console.error("Error generating report:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
