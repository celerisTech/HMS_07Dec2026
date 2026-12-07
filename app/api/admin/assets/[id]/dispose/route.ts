import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AssetStatus } from "prisma-client-custom";

async function _hms_POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { method, date, reason, valueRecovered, notes } = body;
    const assetId = params.id;

    if (!method || !date || !reason) {
      return NextResponse.json({ error: "Missing required fields for disposal" }, { status: 400 });
    }

    const session = await getSession();
    const auditUserId = (session as any)?.id;
    const isValidUser = auditUserId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auditUserId);

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { assignments: { where: { status: "ACTIVE" } } }
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    // Begin Transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Close any active assignments (Automatic Recall)
      if (asset.assignments.length > 0) {
        await tx.assetAssignment.updateMany({
          where: { assetId, status: "ACTIVE" },
          data: {
            status: "DISPOSED_RECALL",
            returnDate: new Date(),
            notes: `Auto-closed due to asset disposal. ${notes || ""}`.trim()
          }
        });
      }

      // 2. Create disposal record
      const disposal = await tx.assetDisposal.create({
        data: {
          assetId,
          disposalMethod: method,
          disposalDate: new Date(date),
          reason,
          // valueRecovered: valueRecovered ? Number(valueRecovered) : null, // Removed from schema as it wasn't there
          notes,
          approvedByUserId: isValidUser ? auditUserId : null,
        }
      });

      // 3. Update Asset status to DISPOSED
      await tx.asset.update({
        where: { id: assetId },
        data: {
          status: AssetStatus.DISPOSED,
          underAMC: false,   // Disable AMC on disposal
          departmentId: null, // Clear department
          wardId: null,      // Clear ward
          roomId: null,      // Clear room
          bedId: null        // Clear bed
        }
      });

      // 4. Create Audit Log
      await tx.assetAuditLog.create({
        data: {
          assetId,
          action: "DISPOSED",
          userId: isValidUser ? auditUserId : null,
          details: `Asset permanently disposed via ${method}. Reason: ${reason}. Recovered: ${valueRecovered || 'N/A'}. All assignments terminated.`,
        }
      });

      return disposal;
    });

    return NextResponse.json(result, { status: 200 });

  } catch (error: any) {
    console.error("Error disposing asset:", error);
    return NextResponse.json({ error: "Failed to dispose asset", message: error.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN']);
