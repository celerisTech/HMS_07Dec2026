import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { prisma } from "@/lib/prisma";
import { AssetStatus } from "prisma-client-custom";
import { generatePaymentRequestNumber } from "@/lib/utils/cashier";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { canAccessRoute, canAccessAssets, Privilege } from "@/lib/permissions";

const assetSchema = z.object({
  assetCode: z.string().min(1, "Asset Code is required").max(100, "Asset Code is too long"),
  name: z.string().min(1, "Name is required").max(255, "Name is too long"),
  description: z.string().optional().nullable(),
  manufacturer: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  serialNumber: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  categoryId: z.string().min(1, "Category is required"),
  subCategoryId: z.string().optional().nullable(),
  itemTypeId: z.string().optional().nullable(),
  status: z.nativeEnum(AssetStatus).optional(),
  location: z.string().optional().nullable(),
  purchaseDate: z.string().optional().nullable(),
  purchaseCost: z.coerce.number().min(0, "Cost cannot be negative").optional().nullable(),
  salvageValue: z.coerce.number().min(0, "Salvage value cannot be negative").optional().nullable(),
  depreciationMethod: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  warrantyExpiryDate: z.string().optional().nullable(),
  expectedLifeYears: z.coerce.number().min(0, "Expected life cannot be negative").max(100, "Expected life looks anomalously high").optional().nullable(),
  depreciationPercentage: z.coerce.number().min(0).max(100).optional().nullable(),
  notes: z.string().optional().nullable(),
  wardId: z.string().optional().nullable(),
  roomId: z.string().optional().nullable(),
  bedId: z.string().optional().nullable(),
  // AMC Info
  underAMC: z.boolean().optional(),
  amcVendor: z.string().optional().nullable(),
  amcStartDate: z.string().optional().nullable(),
  amcExpiryDate: z.string().optional().nullable(),
  amcCost: z.coerce.number().min(0).optional().nullable(),
  amcNotes: z.string().optional().nullable(),
});

// In-memory cache for assets list (15s TTL)
const assetsCache = new Map<string, { data: any; expiry: number }>();

function invalidateAssetsCache() {
  assetsCache.clear();
}

async function _hms_GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const privilege = (session.privilege || session.role) as Privilege;
    if (session.role !== "ADMIN" && !canAccessRoute("/api/admin/assets", privilege) && !canAccessAssets(privilege, session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const cacheKey = searchParams.toString();
    const now = Date.now();
    const cached = assetsCache.get(cacheKey);
    if (cached && cached.expiry > now) {
      return NextResponse.json(cached.data);
    }

    const departmentId = searchParams.get('departmentId');
    const categoryId = searchParams.get('categoryId');
    const status = searchParams.get('status') as AssetStatus | null;
    const search = searchParams.get('search');

    const where: any = {};
    if (departmentId) where.departmentId = departmentId;
    if (categoryId) where.categoryId = categoryId;
    if (status) {
      where.status = status;
    } else {
      where.status = { not: AssetStatus.DISPOSED };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { assetCode: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
      ];
    }

    const page = searchParams.get('page');
    const limit = searchParams.get('limit');

    if (page || limit) {
      const pageNum = parseInt(page || '1');
      const limitNum = parseInt(limit || '10');
      const skip = (pageNum - 1) * limitNum;

      const [assets, total] = await Promise.all([
        prisma.asset.findMany({
          where,
          skip,
          take: limitNum,
          include: {
            department: true,
            category: true,
            supplier: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.asset.count({ where }),
      ]);

      return NextResponse.json({
        success: true,
        data: assets,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        }
      });
    }

    const assets = await prisma.asset.findMany({
      where,
      take: 100, // Safety limit to avoid performance degradation on large DBs
      include: {
        department: true,
        category: true,
        supplier: true,
      },
      orderBy: { createdAt: "desc" },
    });

    assetsCache.set(cacheKey, { data: assets, expiry: now + 15000 });

    return NextResponse.json(assets);
  } catch (error: any) {
    console.error("Error fetching assets:", error);
    return NextResponse.json(
      { error: "Failed to fetch assets" },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can create assets" }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = assetSchema.parse(body);

    const asset = await prisma.asset.create({
      data: {
        assetCode: validatedData.assetCode,
        name: validatedData.name,
        description: validatedData.description,
        manufacturer: validatedData.manufacturer,
        model: validatedData.model,
        serialNumber: validatedData.serialNumber,
        departmentId: validatedData.departmentId || null,
        categoryId: validatedData.categoryId,
        subCategoryId: validatedData.subCategoryId || null,
        itemTypeId: validatedData.itemTypeId || null,
        status: validatedData.status || AssetStatus.ACTIVE,
        location: validatedData.location,
        purchaseDate: validatedData.purchaseDate ? new Date(validatedData.purchaseDate) : null,
        purchaseCost: validatedData.purchaseCost || null,
        salvageValue: validatedData.salvageValue || null,
        depreciationMethod: validatedData.depreciationMethod || "STRAIGHT_LINE",
        supplierId: validatedData.supplierId || null,
        warrantyExpiryDate: validatedData.warrantyExpiryDate ? new Date(validatedData.warrantyExpiryDate) : null,
        expectedLifeYears: validatedData.expectedLifeYears || null,
        depreciationPercentage: validatedData.depreciationPercentage || null,
        notes: validatedData.notes,
        wardId: validatedData.wardId || null,
        roomId: validatedData.roomId || null,
        bedId: validatedData.bedId || null,
        underAMC: validatedData.underAMC || false,
        amcVendor: validatedData.amcVendor,
        amcStartDate: validatedData.amcStartDate ? new Date(validatedData.amcStartDate) : null,
        amcExpiryDate: validatedData.amcExpiryDate ? new Date(validatedData.amcExpiryDate) : null,
        amcCost: validatedData.amcCost || null,
        amcNotes: validatedData.amcNotes,
      },
      include: {
        department: true,
        category: true,
        subCategory: true,
        itemType: true,
        supplier: true,
      }
    });

    return NextResponse.json(asset, { status: 201 });
  } catch (error: any) {

    console.error("Error creating asset:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Asset Code or Serial Number already exists" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create asset" },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
