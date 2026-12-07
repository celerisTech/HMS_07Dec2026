import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { syncSupplierToBillingLedger } from "@/lib/services/billing-ledger.service";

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

async function _hms_GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get("entityType");

    const suppliers = await prisma.supplier.findMany({
      // @ts-ignore - Prisma types are out of sync in current environment despite successful generation
      where: (entityType ? {
        OR: [
          { entityType: { contains: entityType } },
          { entityType: entityType }
        ]
      } : undefined) as any,
      orderBy: { name: "asc" },
    });

    return NextResponse.json(suppliers);
  } catch (error: any) {
    console.error("Error fetching suppliers:", error);
    return NextResponse.json({ error: "Failed to fetch suppliers" }, { status: 500 });
  }
}

async function _hms_POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = supplierSchema.parse(body);

    const supplier = await prisma.supplier.create({
      data: {
        ...validatedData,
        email: validatedData.email === "" ? null : validatedData.email,
      } as any,
    });

    // Automatically sync to Celeris Billing's Ledger Master (Sundry Creditors)
    try {
      await syncSupplierToBillingLedger(supplier);
    } catch (syncErr) {
      console.error('[Supplier Sync] Failed to sync supplier to billing ledger:', syncErr);
    }

    return NextResponse.json(supplier, { status: 201 });
  } catch (error: any) {
    console.error("Error creating supplier:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create supplier" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
