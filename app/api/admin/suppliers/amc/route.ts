import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { prisma } from "@/lib/prisma";

async function _hms_GET() {
  try {
    // Fetch suppliers that have assets linked to them
    const suppliers = await prisma.supplier.findMany({
      where: {
        assets: {
          some: {} // Only suppliers with at least one asset
        }
      },
      select: {
        id: true,
        name: true,
        _count: {
          select: { assets: true }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    return NextResponse.json(suppliers);
  } catch (error) {
    console.error("Error fetching AMC suppliers:", error);
    return NextResponse.json({ error: "Failed to fetch suppliers" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
