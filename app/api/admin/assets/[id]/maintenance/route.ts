import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MaintenanceStatus } from "prisma-client-custom";
import { generatePaymentRequestNumber } from "@/lib/utils/cashier";
import { createBillingPaymentVoucher } from "@/lib/services/billing-ledger.service";

async function _hms_GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const records = await prisma.maintenanceRecord.findMany({
      where: { assetId: params.id },
      orderBy: { scheduledDate: "desc" },
    });
    return NextResponse.json(records);
  } catch (error: any) {
    console.error("Error fetching maintenance records:", error);
    return NextResponse.json(
      { error: "Failed to fetch maintenance records" },
      { status: 500 }
    );
  }
}

async function _hms_POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const {
      maintenanceType,
      status,
      priority,
      scheduledDate,
      completedDate,
      cost,
      notes,
      nextDueDate,
      serviceCompanyId,
      technicianName,
      technicianContact,
      paymentMode,
      paymentLedgerId,
    } = body;

    const effectiveScheduledDate = scheduledDate || completedDate || new Date().toISOString();

    if (!maintenanceType) {
      return NextResponse.json(
        { error: "maintenanceType is required" },
        { status: 400 }
      );
    }
    
    // Auto-generate ID e.g., MNT-2026-XXXX
    const count = await prisma.maintenanceRecord.count();
    const year = new Date().getFullYear();
    const maintenanceRequestId = `MNT-${year}-${String(count + 1).padStart(4, '0')}`;

    const record = await prisma.maintenanceRecord.create({
      data: {
        maintenanceRequestId,
        assetId: params.id,
        maintenanceType,
        status: status || MaintenanceStatus.SCHEDULED,
        priority: priority || "MEDIUM",
        scheduledDate: new Date(effectiveScheduledDate),
        completedDate: completedDate ? new Date(completedDate) : null,
        cost: cost ? Number(cost) : null,
        notes,
        nextDueDate: nextDueDate ? new Date(nextDueDate) : null,
        serviceCompanyId,
        technicianName,
        technicianContact,
      },
      include: {
        serviceCompany: true
      }
    });

    // Log the maintenance action in audit log
    await prisma.assetAuditLog.create({
      data: {
        assetId: params.id,
        action: status === "COMPLETED" ? "MAINTENANCE_COMPLETED" : "MAINTENANCE_STARTED",
        details: `Maintenance ${maintenanceRequestId} (${maintenanceType}) - ${status}.${record.serviceCompany ? ' Provider: ' + record.serviceCompany.name : ''} Cost: ${cost ? '$' + cost : 'N/A'}`
      }
    });

    // Send Maintenance Cost to Cashier as PENDING (Cashier will confirm and post to Billing)
    if (cost && Number(cost) > 0) {
      const paymentRequestNumber = await generatePaymentRequestNumber(prisma);
      // @ts-ignore
      await prisma.cashierPaymentRequest.create({
        data: {
          requestNumber: paymentRequestNumber,
          requestType: 'ASSET_MAINTENANCE',
          amount: Number(cost),
          status: 'PENDING',
          requestedBy: 'Maintenance Dept',
          ledgerName: record.serviceCompany?.name || 'Unknown Provider',
          asset: { connect: { id: params.id } },
          maintenance: { connect: { id: record.id } },
          supplier: serviceCompanyId ? { connect: { id: serviceCompanyId } } : undefined,
          notes: `Maintenance Cost for ${maintenanceType}: ${maintenanceRequestId}`
        }
      });
    }

    // Handle nextDueDate Auto-scheduling for preventive
    if (status === MaintenanceStatus.COMPLETED && nextDueDate && maintenanceType === "PREVENTIVE") {
      const nextCount = count + 1;
      const nextRequestId = `MNT-${year}-${String(nextCount + 1).padStart(4, '0')}`;
      await prisma.maintenanceRecord.create({
        data: {
          maintenanceRequestId: nextRequestId,
          assetId: params.id,
          maintenanceType: "PREVENTIVE",
          status: MaintenanceStatus.SCHEDULED,
          priority: priority || "MEDIUM",
          scheduledDate: new Date(nextDueDate),
          notes: "Auto-scheduled from previous completion"
        }
      });
    }

    // Optionally update asset status if maintenance is in progress
    if (status === MaintenanceStatus.IN_PROGRESS) {
      await prisma.asset.update({
        where: { id: params.id },
        data: { status: "IN_MAINTENANCE" }
      });
    } else if (status === MaintenanceStatus.COMPLETED) {
      await prisma.asset.update({
        where: { id: params.id },
        data: { status: "ACTIVE" }
      });
    }

    return NextResponse.json(record, { status: 201 });
  } catch (error: any) {
    console.error("Error creating maintenance record:", error);
    return NextResponse.json(
      { error: "Failed to create maintenance record" },
      { status: 500 }
    );
  }
}

async function _hms_PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return NextResponse.json({ error: "Maintenance Record ID is required" }, { status: 400 });
    }

    const currentRecord = await prisma.maintenanceRecord.findUnique({
      where: { id }
    });

    if (!currentRecord) {
      return NextResponse.json({ error: "Maintenance record not found" }, { status: 404 });
    }

    // Begin Transaction for Update
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.maintenanceRecord.update({
        where: { id },
        data: {
          maintenanceType: data.maintenanceType,
          status: data.status,
          priority: data.priority,
          scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : undefined,
          completedDate: data.completedDate ? new Date(data.completedDate) : null,
          cost: data.cost ? Number(data.cost) : null,
          notes: data.notes,
          nextDueDate: data.nextDueDate ? new Date(data.nextDueDate) : null,
          serviceCompanyId: data.serviceCompanyId,
          technicianName: data.technicianName,
          technicianContact: data.technicianContact,
        },
        include: {
          serviceCompany: true
        }
      });

      // Audit Log for update
      await tx.assetAuditLog.create({
        data: {
          assetId: params.id,
          action: data.status === "COMPLETED" ? "MAINTENANCE_COMPLETED" : "UPDATED",
          details: `Maintenance ${updated.maintenanceRequestId} updated. Status: ${updated.status}.${updated.serviceCompany ? ' Provider: ' + updated.serviceCompany.name : ''}`,
        }
      });

      // Status logic: if completed, update asset status to ACTIVE
      if (data.status === MaintenanceStatus.COMPLETED) {
        await tx.asset.update({
          where: { id: params.id },
          data: { status: "ACTIVE" }
        });

        // Auto-schedule next if preventive and not already scheduled
        if (updated.maintenanceType === "PREVENTIVE" && updated.nextDueDate) {
          const count = await tx.maintenanceRecord.count();
          const year = new Date().getFullYear();
          const nextRequestId = `MNT-${year}-${String(count + 1).padStart(4, '0')}`;
          
          await tx.maintenanceRecord.create({
            data: {
              maintenanceRequestId: nextRequestId,
              assetId: params.id,
              maintenanceType: "PREVENTIVE",
              status: MaintenanceStatus.SCHEDULED,
              priority: updated.priority,
              scheduledDate: new Date(updated.nextDueDate),
              notes: "Auto-scheduled from completion of " + updated.maintenanceRequestId
            }
          });
        }
      } else if (data.status === MaintenanceStatus.IN_PROGRESS) {
        await tx.asset.update({
          where: { id: params.id },
          data: { status: "IN_MAINTENANCE" }
        });
      }

      // Sync Payment Request in PATCH
      if (updated.cost && Number(updated.cost) > 0) {
        // @ts-ignore
        const existingRequest = await (tx as any).cashierPaymentRequest.findFirst({
          where: { maintenanceId: updated.id }
        });

        if (existingRequest) {
          if (existingRequest.status === 'PENDING') {
            await tx.cashierPaymentRequest.update({
              where: { id: existingRequest.id },
              data: {
                amount: Number(updated.cost),
                ledgerName: updated.serviceCompany?.name || 'Unknown Provider',
                supplierId: updated.serviceCompanyId,
              }
            });
          }
        } else {
          const paymentRequestNumber = await generatePaymentRequestNumber(tx);
          // @ts-ignore
          await (tx as any).cashierPaymentRequest.create({
            data: {
              requestNumber: paymentRequestNumber,
              requestType: 'ASSET_MAINTENANCE',
              amount: Number(updated.cost),
              status: 'PENDING',
              requestedBy: 'Maintenance Dept',
              ledgerName: updated.serviceCompany?.name || 'Unknown Provider',
              asset: { connect: { id: params.id } },
              maintenance: { connect: { id: updated.id } },
              supplier: updated.serviceCompanyId ? { connect: { id: updated.serviceCompanyId } } : undefined,
              notes: `Maintenance Cost for ${updated.maintenanceType}: ${updated.maintenanceRequestId}`
            }
          });
        }
      }

      return updated;
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error updating maintenance record:", error);
    return NextResponse.json({ error: "Failed to update maintenance record" }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
export const POST = withAuth(_hms_POST, ['ADMIN']);
export const PATCH = withAuth(_hms_PATCH, ['ADMIN']);
