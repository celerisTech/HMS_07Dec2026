import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createBillingPaymentVoucher } from "@/lib/services/billing-ledger.service";

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      assetIds, 
      supplierId, 
      amcVendor, 
      amcStartDate, 
      amcExpiryDate, 
      amcCost, 
      amcNotes,
      paymentMode,
      paymentLedgerId
    } = body;

    if (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0) {
      return NextResponse.json({ error: "No assets selected for renewal" }, { status: 400 });
    }

    let renewedAssets: any[] = [];

    // Execute in a transaction to ensure all or nothing
    await prisma.$transaction(async (tx) => {
      // Fetch current state of assets for audit logging and voucher generation
      const currentAssets = await tx.asset.findMany({
        where: { id: { in: assetIds } },
        select: {
          id: true,
          name: true,
          assetCode: true,
          amcVendor: true,
          amcStartDate: true,
          amcExpiryDate: true,
          amcCost: true,
          amcNotes: true,
          underAMC: true,
          supplierId: true
        }
      });

      renewedAssets = currentAssets;

      // Update assets
      await tx.asset.updateMany({
        where: { id: { in: assetIds } },
        data: {
          supplierId,
          amcVendor,
          amcStartDate: amcStartDate ? new Date(amcStartDate) : null,
          amcExpiryDate: amcExpiryDate ? new Date(amcExpiryDate) : null,
          amcCost: amcCost || 0,
          amcNotes,
          underAMC: true,
          version: { increment: 1 }
        }
      });

      // Create Audit Logs
      const auditLogEntries = currentAssets.map(asset => ({
        assetId: asset.id,
        action: "AMC_UPDATED",
        details: JSON.stringify({
          previous: {
            amcVendor: asset.amcVendor,
            amcStartDate: asset.amcStartDate,
            amcExpiryDate: asset.amcExpiryDate,
            amcCost: asset.amcCost,
            amcNotes: asset.amcNotes,
            underAMC: asset.underAMC,
            supplierId: asset.supplierId
          },
          current: {
            amcVendor,
            amcStartDate,
            amcExpiryDate,
            amcCost,
            amcNotes,
            underAMC: true,
            supplierId
          },
        })
      }));

      // Create Many Audit Logs
      await tx.assetAuditLog.createMany({
        data: auditLogEntries
      });
    });

    // Automatically create Payment Voucher in Celeris Billing for each renewed asset
    if (amcCost && Number(amcCost) > 0) {
      for (const asset of renewedAssets) {
        try {
          await createBillingPaymentVoucher({
            assetId: asset.id,
            assetCode: asset.assetCode || null,
            assetName: asset.name,
            maintenanceRequestId: `AMC-${asset.assetCode || asset.id.slice(0, 8)}`,
            amount: Number(amcCost),
            paymentMode: paymentMode || 'Cash',
            paymentLedgerId: paymentLedgerId ? Number(paymentLedgerId) : null,
            serviceCompanyId: supplierId || null,
            serviceCompanyName: amcVendor || null,
            maintenanceType: 'AMC Renewal',
            notes: amcNotes || 'Annual Maintenance Contract Renewal'
          });
        } catch (err) {
          console.error('[Bulk AMC Renew] Error creating billing payment voucher:', err);
        }
      }
    }

    return NextResponse.json({ success: true, message: `Successfully renewed AMC for ${assetIds.length} assets` });
  } catch (error) {
    console.error("Error in bulk AMC renewal:", error);
    return NextResponse.json({ error: "Failed to process bulk renewal" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN']);
