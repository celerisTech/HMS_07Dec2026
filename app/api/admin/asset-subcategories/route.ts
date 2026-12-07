import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextResponse } from "next/server";
import { PrismaClient } from "prisma-client-custom";

const prisma = new PrismaClient();

async function _hms_GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get("categoryId");

    const whereClause = categoryId ? { categoryId } : {};

    const subCategories = await prisma.assetSubCategory.findMany({
      where: whereClause,
      orderBy: { name: "asc" },
      include: {
        category: true,
      }
    });
    return NextResponse.json(subCategories);
  } catch (error: any) {
    console.error("Error fetching asset subcategories:", error);
    return NextResponse.json(
      { error: "Failed to fetch asset subcategories" },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description, categoryId } = body;

    if (!name || !categoryId) {
      return NextResponse.json(
        { error: "Category ID and Subcategory name are required" },
        { status: 400 }
      );
    }

    const subCategory = await prisma.assetSubCategory.create({
      data: {
        name,
        description,
        categoryId,
      },
    });

    return NextResponse.json(subCategory, { status: 201 });
  } catch (error: any) {
    console.error("Error creating asset subcategory:", error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Subcategory name must be unique within the category" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create asset subcategory" },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
