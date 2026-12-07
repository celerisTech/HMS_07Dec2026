import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

async function _hms_GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supplierId = params.id;

    if (!supplierId) {
      return NextResponse.json({ error: "Supplier ID is required" }, { status: 400 });
    }

    const assets = await prisma.asset.findMany({
      where: {
        supplierId: supplierId,
        status: { not: 'DISPOSED' }
      },
      include: {
        category: { select: { name: true } },
        department: { select: { name: true } },
      },
      orderBy: {
        name: 'asc'
      }
    });

    // Calculate dynamic AMC status for grouping/sorting
    const now = new Date();
    const assetsWithStatus = assets.map(asset => {
      let amcStatus = "NO_AMC";
      
      if (asset.underAMC && asset.amcExpiryDate) {
        const expiryDate = new Date(asset.amcExpiryDate);
        const timeDiff = expiryDate.getTime() - now.getTime();
        const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

        if (daysDiff < 0) {
          amcStatus = "EXPIRED";
        } else if (daysDiff <= 30) {
          amcStatus = "EXPIRING_SOON";
        } else {
          amcStatus = "ACTIVE";
        }
      }

      return {
        ...asset,
        amcStatus
      };
    });

    // Sort: EXPIRED -> EXPIRING_SOON -> ACTIVE -> NO_AMC
    const statusOrder: Record<string, number> = {
      "EXPIRED": 1,
      "EXPIRING_SOON": 2,
      "ACTIVE": 3,
      "NO_AMC": 4
    };

    assetsWithStatus.sort((a, b) => statusOrder[a.amcStatus] - statusOrder[b.amcStatus]);

    return NextResponse.json(assetsWithStatus);
  } catch (error) {
    console.error("Error fetching supplier AMC assets:", error);
    return NextResponse.json({ error: "Failed to fetch assets" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
