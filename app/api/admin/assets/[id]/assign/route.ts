import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { getSession } from "@/lib/session";

// const prisma = new PrismaClient(); // Using global prisma client

const assignSchema = z.object({
  departmentId: z.string().optional().nullable(),
  assignedToEmployeeId: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

async function _hms_POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const validatedData = assignSchema.parse(body);

    const assetId = params.id;

    // Check if asset exists and is available
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { assignments: { where: { status: "ACTIVE" } } }
    });

    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    if (asset.status !== "ACTIVE") {
      return NextResponse.json({ error: "Asset is not available for assignment (Must be ACTIVE)" }, { status: 400 });
    }

    const session = await getSession();
    // if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Begin Transaction
    const result = await prisma.$transaction(async (tx) => {
      let previousAssignmentInfo = "None";
      
      // If there is an active assignment, close it
      if (asset.assignments.length > 0) {
        const prev = asset.assignments[0];
        await tx.assetAssignment.update({
          where: { id: prev.id },
          data: {
            status: "TRANSFERRED",
            returnDate: new Date()
          }
        });
        
        const prevDept = prev.departmentId ? await tx.department.findUnique({ where: { id: prev.departmentId }, select: { name: true } }) : null;
        const prevEmp = prev.assignedToEmployeeId ? await tx.employee.findUnique({ where: { id: prev.assignedToEmployeeId }, select: { firstName: true, lastName: true } }) : null;
        
        previousAssignmentInfo = `${prevDept?.name || "No Dept"} / ${prevEmp ? `${prevEmp.firstName} ${prevEmp.lastName}` : "No Staff"}`;
      }

      // Create new assignment
      const newAssignment = await tx.assetAssignment.create({
        data: {
          assetId,
          departmentId: validatedData.departmentId || null,
          assignedToEmployeeId: validatedData.assignedToEmployeeId || null,
          status: "ACTIVE",
          notes: validatedData.notes
        }
      });

      // Update Asset department
      await tx.asset.update({
        where: { id: assetId },
        data: {
          departmentId: validatedData.departmentId || asset.departmentId,
        }
      });

      // Fetch Names for Audit Log
      const [dept, emp] = await Promise.all([
        validatedData.departmentId ? tx.department.findUnique({ where: { id: validatedData.departmentId }, select: { name: true } }) : null,
        validatedData.assignedToEmployeeId ? tx.employee.findUnique({ where: { id: validatedData.assignedToEmployeeId }, select: { firstName: true, lastName: true } }) : null,
      ]);

      const deptName = dept?.name || "N/A";
      const empName = emp ? `${emp.firstName} ${emp.lastName}` : "N/A";

      // Create Audit Log
      const auditUserId = (session as any)?.id;
      const isValidUser = auditUserId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auditUserId);
      
      await tx.assetAuditLog.create({
        data: {
          assetId,
          action: asset.assignments.length > 0 ? "TRANSFERRED" : "ASSIGNED",
          userId: isValidUser ? auditUserId : null,
          details: `Current: Dept: ${deptName}, Staff: ${empName}. (Prev: ${previousAssignmentInfo}). Notes: ${validatedData.notes || 'N/A'}`,
        }
      });

      return newAssignment;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("Error assigning asset:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to assign asset" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN']);
