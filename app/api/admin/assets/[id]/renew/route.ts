import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createBillingPaymentVoucher } from "@/lib/services/billing-ledger.service";

async function _hms_POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const assetId = params.id;
    const body = await request.json();
    
    const { amcVendor, amcStartDate, amcExpiryDate, amcCost, amcNotes } = body;

    if (!assetId || !amcVendor || !amcStartDate || !amcExpiryDate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Get current asset state to record previous values in audit log
    const prevAsset = await prisma.asset.findUnique({
      where: { id: assetId }
    });

    if (!prevAsset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const previousAmcData = {
      amcVendor: prevAsset.amcVendor,
      amcStartDate: prevAsset.amcStartDate,
      amcExpiryDate: prevAsset.amcExpiryDate,
      amcCost: prevAsset.amcCost,
      amcNotes: prevAsset.amcNotes
    };

    const currentAmcData = {
      amcVendor,
      amcStartDate: new Date(amcStartDate),
      amcExpiryDate: new Date(amcExpiryDate),
      amcCost,
      amcNotes
    };

    // Update asset and create audit log in a transaction
    const [updatedAsset] = await prisma.$transaction([
      prisma.asset.update({
        where: { id: assetId },
        data: {
          underAMC: true,
          ...currentAmcData
        }
      }),
      prisma.assetAuditLog.create({
        data: {
          assetId,
          action: "AMC_UPDATED",
          details: JSON.stringify({
            previous: previousAmcData,
            current: currentAmcData
          })
        }
      })
    ]);

    // Automatically create Payment Voucher in Billing if AMC Cost was specified
    if (amcCost && Number(amcCost) > 0) {
      try {
        await createBillingPaymentVoucher({
          assetId,
          assetCode: updatedAsset.assetCode,
          assetName: updatedAsset.name,
          maintenanceRequestId: `AMC-RENEW-${updatedAsset.assetCode || assetId.slice(0, 6)}`,
          amount: Number(amcCost),
          paymentMode: 'Cash',
          serviceCompanyName: amcVendor,
          maintenanceType: 'AMC Renewal',
          notes: amcNotes || 'Annual Maintenance Contract Renewal'
        });
      } catch (err) {
        console.error('[AMC Renew] Failed to create billing payment voucher:', err);
      }
    }

    return NextResponse.json(updatedAsset);
  } catch (error) {
    console.error("Error renewing AMC:", error);
    return NextResponse.json({ error: "Failed to renew AMC" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN']);
