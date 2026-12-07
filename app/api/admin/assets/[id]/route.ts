import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AssetStatus } from "prisma-client-custom";
import { generatePaymentRequestNumber } from "@/lib/utils/cashier";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { canAccessRoute, canAccessAssets, Privilege } from "@/lib/permissions";

const assetSchema = z.object({
  assetCode: z.string().min(1, "Asset Code is required").max(100).optional(),
  name: z.string().min(1, "Name is required").max(255).optional(),
  description: z.string().optional().nullable(),
  manufacturer: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  serialNumber: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  categoryId: z.string().optional(),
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
  expectedLifeYears: z.coerce.number().min(0, "Expected life cannot be negative").optional().nullable(),
  depreciationPercentage: z.coerce.number().min(0).max(100).optional().nullable(),
  notes: z.string().optional().nullable(),
  wardId: z.string().optional().nullable(),
  roomId: z.string().optional().nullable(),
  bedId: z.string().optional().nullable(),
  version: z.number().optional(),
  // AMC Info
  underAMC: z.boolean().optional(),
  amcVendor: z.string().optional().nullable(),
  amcStartDate: z.string().optional().nullable(),
  amcExpiryDate: z.string().optional().nullable(),
  amcCost: z.coerce.number().min(0).optional().nullable(),
  amcNotes: z.string().optional().nullable(),
});

async function _hms_GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const privilege = (session.privilege || session.role) as Privilege;
    if (session.role !== "ADMIN" && !canAccessRoute("/api/admin/assets", privilege) && !canAccessAssets(privilege, session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const asset = await prisma.asset.findUnique({
      where: { id: params.id },
      include: {
        department: true,
        category: true,
        subCategory: true,
        itemType: true,
        supplier: true,
        ward: true,
        room: true,
        bed: true,
        maintenanceRecords: { 
          orderBy: { scheduledDate: "desc" },
          include: { serviceCompany: true }
        },
        assignments: { 
          orderBy: { assignedDate: "desc" },
          include: { employee: true, department: true }
        },
        auditLogs: { 
          orderBy: { createdAt: "desc" },
          include: { user: { select: { username: true } } }
        },
      },
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    return NextResponse.json(asset);
  } catch (error: any) {
    console.error("Error fetching asset:", error);
    return NextResponse.json(
      { error: "Failed to fetch asset", message: error.message },
      { status: 500 }
    );
  }
}

async function _hms_PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can update assets" }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = assetSchema.parse(body);
    const { version, ...updateFields } = validatedData;
    
    // Check if asset exists
    const existingAsset = await prisma.asset.findUnique({
      where: { id: params.id }
    });

    if (!existingAsset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    // Optimistic Locking Check
    if (version !== undefined && existingAsset.version !== version) {
      return NextResponse.json(
        { error: "Conflict: Asset has been modified by another user. Please refresh and try again." },
        { status: 409 }
      );
    }

    const dataToUpdate: any = { 
      ...updateFields,
      version: { increment: 1 } 
    };
    if (dataToUpdate.purchaseDate !== undefined) {
      dataToUpdate.purchaseDate = dataToUpdate.purchaseDate ? new Date(dataToUpdate.purchaseDate) : null;
    }
    if (dataToUpdate.warrantyExpiryDate !== undefined) {
      dataToUpdate.warrantyExpiryDate = dataToUpdate.warrantyExpiryDate ? new Date(dataToUpdate.warrantyExpiryDate) : null;
    }
    if (dataToUpdate.departmentId !== undefined) dataToUpdate.departmentId = dataToUpdate.departmentId || null;
    if (dataToUpdate.wardId !== undefined) dataToUpdate.wardId = dataToUpdate.wardId || null;
    if (dataToUpdate.roomId !== undefined) dataToUpdate.roomId = dataToUpdate.roomId || null;
    if (dataToUpdate.bedId !== undefined) dataToUpdate.bedId = dataToUpdate.bedId || null;
    if (dataToUpdate.subCategoryId !== undefined) dataToUpdate.subCategoryId = dataToUpdate.subCategoryId || null;
    if (dataToUpdate.itemTypeId !== undefined) dataToUpdate.itemTypeId = dataToUpdate.itemTypeId || null;
    if (dataToUpdate.supplierId !== undefined) dataToUpdate.supplierId = dataToUpdate.supplierId || null;
    if (dataToUpdate.amcStartDate !== undefined) {
      dataToUpdate.amcStartDate = dataToUpdate.amcStartDate ? new Date(dataToUpdate.amcStartDate) : null;
    }
    if (dataToUpdate.amcExpiryDate !== undefined) {
      dataToUpdate.amcExpiryDate = dataToUpdate.amcExpiryDate ? new Date(dataToUpdate.amcExpiryDate) : null;
    }
    if (dataToUpdate.depreciationPercentage !== undefined) {
      dataToUpdate.depreciationPercentage = dataToUpdate.depreciationPercentage ? parseFloat(dataToUpdate.depreciationPercentage as any) : null;
    }

    const updatedAsset = await prisma.asset.update({
      where: { id: params.id },
      data: dataToUpdate,
      include: {
        department: true,
        category: true,
        supplier: true,
      },
    });


    // --- AMC AUDIT LOGGING ---
    const amcFields = ['amcVendor', 'amcStartDate', 'amcExpiryDate', 'amcCost', 'underAMC'];
    const amcChanged = amcFields.some(field => {
      const newVal = updateFields[field as keyof typeof updateFields];
      const oldVal = (existingAsset as any)[field];
      
      if (newVal === undefined) return false;
      if (newVal === null && oldVal === null) return false;
      
      if (field.toLowerCase().includes('date')) {
        const d1 = newVal ? new Date(newVal as string).getTime() : null;
        const d2 = oldVal ? new Date(oldVal as Date).getTime() : null;
        return d1 !== d2;
      }
      
      return String(newVal) !== String(oldVal);
    });

    if (amcChanged) {
      try {
        await prisma.assetAuditLog.create({
          data: {
            assetId: params.id,
            action: "AMC_UPDATED",
            userId: (auditId => auditId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auditId) ? auditId : null)((session as any).id || (session as any).userId),
            details: JSON.stringify({
              previous: {
                amcVendor: (existingAsset as any).amcVendor,
                amcStartDate: (existingAsset as any).amcStartDate,
                amcExpiryDate: (existingAsset as any).amcExpiryDate,
                amcCost: (existingAsset as any).amcCost,
                underAMC: (existingAsset as any).underAMC
              },
              current: {
                amcVendor: (updatedAsset as any).amcVendor,
                amcStartDate: (updatedAsset as any).amcStartDate,
                amcExpiryDate: (updatedAsset as any).amcExpiryDate,
                amcCost: (updatedAsset as any).amcCost,
                underAMC: (updatedAsset as any).underAMC
              }
            })
          }
        });
      } catch (logError) {
        console.error("Failed to create AMC audit log:", logError);
        // We don't throw here to avoid 500 error if the asset update itself succeeded
      }
    }
    // -------------------------

    return NextResponse.json(updatedAsset);
  } catch (error: any) {
    console.error("Error updating asset:", error);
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
      { error: "Failed to update asset" },
      { status: 500 }
    );
  }
}

async function _hms_DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can delete assets" }, { status: 403 });
    }

    await prisma.asset.delete({
      where: { id: params.id },
    });
    
    return NextResponse.json({ message: "Asset deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting asset:", error);
    return NextResponse.json(
      { error: "Failed to delete asset" },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const PUT = withAuth(_hms_PUT, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
