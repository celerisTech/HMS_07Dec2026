import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { PrismaClient } from "prisma-client-custom";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { syncSupplierToBillingLedger } from "@/lib/services/billing-ledger.service";

const prisma = new PrismaClient();

const supplierSchema = z.object({
  name: z.string().min(1, "Supplier name is required").regex(/^[a-zA-Z\s\-]+$/, "Name can only contain letters, spaces, and hyphens"),
  entityType: z.string().optional().nullable(),
  accountingGroup: z.string().optional().nullable(),
  accountCode: z.string().optional().nullable(),
  billingAddress: z.string().optional().nullable(),
  billingCity: z.string().regex(/^[a-zA-Z\s]*$/, "City must contain alphabets and spaces only").optional().nullable(),
  billingPincode: z.string().regex(/^\d{6}$|^\s*$/, "Pincode must be exactly 6 digits").optional().nullable(),
  billingState: z.string().regex(/^[a-zA-Z\s]*$/, "State must contain alphabets and spaces only").optional().nullable(),
  shippingAddress: z.string().optional().nullable(),
  shippingCity: z.string().regex(/^[a-zA-Z\s]*$/, "City must contain alphabets and spaces only").optional().nullable(),
  shippingPincode: z.string().regex(/^\d{6}$|^\s*$/, "Pincode must be exactly 6 digits").optional().nullable(),
  shippingState: z.string().regex(/^[a-zA-Z\s]*$/, "State must contain alphabets and spaces only").optional().nullable(),
  contactPerson: z.string().regex(/^[a-zA-Z\s\-]*$/, "Contact person can only contain letters, spaces, and hyphens").optional().nullable(),
  phone: z.string().regex(/^\d{10}$|^\s*$/, "Phone number must be exactly 10 digits").optional().nullable(),
  email: z.string().email("Invalid email").optional().nullable().or(z.literal("")),
  gstinNumber: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$|^\s*$/, "Invalid GSTIN format").optional().nullable(),
  panNumber: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$|^\s*$/, "Invalid PAN format").optional().nullable(),
  registrationType: z.string().optional().nullable(),
  taxPercentage: z.coerce.number().min(0, "Tax percentage cannot be negative").max(100, "Tax percentage cannot exceed 100%").optional().nullable(),
  openingBalance: z.coerce.number().optional().nullable(),
  balanceType: z.string().optional().nullable(),
  creditLimit: z.coerce.number().optional().nullable(),
  creditDays: z.coerce.number().int().optional().nullable(),
  enableOverdueWarning: z.boolean().optional(),
  bankName: z.string().regex(/^[a-zA-Z\s\-]*$/, "Bank name can only contain letters, spaces, and hyphens").optional().nullable(),
  accountNumber: z.string().regex(/^\d{1,20}$/, "Account number must be numeric and up to 20 digits").optional().nullable().or(z.literal("")),
  ifscCode: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$|^\s*$/, "Invalid IFSC format").optional().nullable(),
  branchName: z.string().regex(/^[a-zA-Z\s\-]*$/, "Branch name can only contain letters, spaces, and hyphens").optional().nullable(),
  defaultPaymentMode: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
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

    const supplier = await prisma.supplier.findUnique({
      where: { id: params.id },
      include: { assets: true },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    // Automatically sync updated details to Celeris Billing's Ledger Master (Sundry Creditors)
    try {
      await syncSupplierToBillingLedger(supplier);
    } catch (syncErr) {
      console.error('[Supplier Sync] Failed to sync supplier to billing ledger:', syncErr);
    }

    return NextResponse.json(supplier);
  } catch (error: any) {
    console.error("Error fetching supplier:", error);
    return NextResponse.json({ error: "Failed to fetch supplier" }, { status: 500 });
  }
}

async function _hms_PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = supplierSchema.parse(body);

    const supplier = await prisma.supplier.update({
      where: { id: params.id },
      data: {
        ...validatedData,
        email: validatedData.email === "" ? null : validatedData.email,
      },
    });

    return NextResponse.json(supplier);
  } catch (error: any) {
    console.error("Error updating supplier:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update supplier" }, { status: 500 });
  }
}

async function _hms_DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if supplier has assets linked
    const linkedAssets = await prisma.asset.count({
      where: { supplierId: params.id },
    });

    if (linkedAssets > 0) {
      return NextResponse.json(
        { error: "Cannot delete supplier with linked assets" },
        { status: 400 }
      );
    }

    await prisma.supplier.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "Supplier deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting supplier:", error);
    return NextResponse.json({ error: "Failed to delete supplier" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const PUT = withAuth(_hms_PUT, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
