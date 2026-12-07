import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { prisma } from "@/lib/prisma";

async function _hms_GET() {
  try {
    const categories = await prisma.assetCategory.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json(categories);
  } catch (error: any) {
    console.error("Error fetching asset categories:", error);
    return NextResponse.json(
      { error: "Failed to fetch asset categories" },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    const category = await prisma.assetCategory.create({
      data: {
        name,
        description,
      },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error: any) {
    console.error("Error creating asset category:", error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Category name must be unique" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create asset category" },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
