import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import prisma from "@/lib/prisma";

async function _hms_GET(request: NextRequest) {
  try {
    const wards = await prisma.ward.findMany({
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
      }
    });
    return NextResponse.json(wards);
  } catch (error) {
    console.error("Error fetching locations:", error);
    return NextResponse.json({ error: "Failed to fetch locations" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
