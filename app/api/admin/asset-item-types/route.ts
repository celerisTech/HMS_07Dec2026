import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextResponse } from "next/server";
import { PrismaClient } from "prisma-client-custom";

const prisma = new PrismaClient();

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const subCategoryId = searchParams.get("subCategoryId");

    const whereClause = subCategoryId ? { subCategoryId } : {};

    const itemTypes = await prisma.assetItemType.findMany({
      where: whereClause,
      orderBy: { name: "asc" },
      include: {
        subCategory: true,
      }
    });
    return NextResponse.json(itemTypes);
  } catch (error: any) {
    console.error("Error fetching asset item types:", error);
    return NextResponse.json(
      { error: "Failed to fetch asset item types" },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description, subCategoryId } = body;

    if (!name || !subCategoryId) {
      return NextResponse.json(
        { error: "Subcategory ID and Item Type name are required" },
        { status: 400 }
      );
    }

    const itemType = await prisma.assetItemType.create({
      data: {
        name,
        description,
        subCategoryId,
      },
    });

    return NextResponse.json(itemType, { status: 201 });
  } catch (error: any) {
    console.error("Error creating asset item type:", error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Item type name must be unique within the subcategory" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create asset item type" },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
