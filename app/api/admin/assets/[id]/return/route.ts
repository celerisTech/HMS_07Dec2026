import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { PrismaClient } from "prisma-client-custom";

const prisma = new PrismaClient();

async function _hms_POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const assetId = params.id;

    // Check if asset exists 
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { 
        assignments: { 
          where: { status: "ACTIVE" },
          include: { department: true, employee: true }
        } 
      }
    });

    if (!asset || asset.assignments.length === 0) {
      return NextResponse.json({ error: "Asset is not currently assigned" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Close active assignment
      const closed = await tx.assetAssignment.update({
        where: { id: asset.assignments[0].id },
        data: {
          status: "RETURNED",
          returnDate: new Date(),
          notes: body.notes ? `${asset.assignments[0].notes || ''}\nReturn note: ${body.notes}` : asset.assignments[0].notes
        }
      });

      // Create Audit Log
      const activeAssignment = asset.assignments[0];
      const deptName = activeAssignment.department?.name || "N/A";
      const empName = activeAssignment.employee ? `${activeAssignment.employee.firstName} ${activeAssignment.employee.lastName}` : "N/A";

      await tx.assetAuditLog.create({
        data: {
          assetId,
          action: "RETURNED",
          details: `Asset returned from Dept: ${deptName}, Staff: ${empName}`,
        }
      });

      return closed;
    });

    return NextResponse.json(result, { status: 200 });

  } catch (error: any) {
    console.error("Error returning asset:", error);
    return NextResponse.json({ error: "Failed to return asset" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN']);
