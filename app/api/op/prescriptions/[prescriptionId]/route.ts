import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { opPrescriptionSchema } from '@/lib/validations/prescription';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { prescriptionId: string } }
) {
  try {
    const { prescriptionId } = params;

    // Fetch prescription with related data
    const prescriptions = await prisma.$queryRaw<any[]>`
      SELECT 
        p.*,
        e.firstName as doctorFirstName,
        e.lastName as doctorLastName,
        e.employeeCode as doctorCode,
        v.id as visitId,
        v.visitDate,
        v.tokenNumber
      FROM op_prescriptions p
      LEFT JOIN employees e ON p.prescribedBy = e.id
      LEFT JOIN op_visits v ON p.opVisitId = v.id
      WHERE p.id = ${prescriptionId}
      LIMIT 1
    `;

    if (!prescriptions || prescriptions.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Prescription not found' },
        { status: 404 }
      );
    }

    // Fetch items
    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM op_prescription_items
      WHERE prescriptionId = ${prescriptionId}
      ORDER BY createdAt ASC
    `;

    return NextResponse.json({
      success: true,
      data: { ...prescriptions[0], items },
    });
  } catch (error: any) {
    console.error('Error fetching prescription:', error?.message || String(error));
    return NextResponse.json(
      { success: false, error: 'Failed to fetch prescription' },
      { status: 500 }
    );
  }
}

async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { prescriptionId: string } }
) {
  try {
    const { prescriptionId } = params;
    const body = await request.json();

    // Check if prescription exists and get visit status
    const existing = await prisma.$queryRaw<any[]>`
      SELECT p.*, v.status as visitStatus
      FROM op_prescriptions p
      INNER JOIN op_visits v ON p.opVisitId = v.id
      WHERE p.id = ${prescriptionId}
      LIMIT 1
    `;

    if (!existing || existing.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Prescription not found' },
        { status: 404 }
      );
    }

    // Don't allow editing prescriptions for completed or cancelled visits
    if (existing[0].visitStatus === 'COMPLETED' || existing[0].visitStatus === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Cannot edit prescription for completed or cancelled visit' },
        { status: 400 }
      );
    }

    // Validate prescription data - User requested to remove validation
    // const validatedData = opPrescriptionSchema.parse(body);
    const validatedData = body;

    const isSent = body.sentToPharmacy === true || body.actionType === 'send';
    const status = isSent ? 'SENT' : (body.status || existing[0].status || 'ACTIVE');
    const sentAt = isSent ? new Date() : (existing[0].sentAt || null);

    // Update prescription
    await prisma.$executeRawUnsafe(
      `UPDATE op_prescriptions 
      SET generalInstructions = ?, imageUrl = ?, status = ?, sentAt = ?, updatedAt = ?
      WHERE id = ?`,
      validatedData.generalInstructions || null,
      body.imageUrl || null, // Allow updating image URL
      status,
      sentAt,
      new Date(),
      prescriptionId
    );

    // Delete existing items
    await prisma.$executeRawUnsafe(
      'DELETE FROM op_prescription_items WHERE prescriptionId = ?',
      prescriptionId
    );

    // Create new items
    const now = new Date();
    const itemsToCreate = Array.isArray(validatedData.items) ? validatedData.items : [];
    for (const item of itemsToCreate) {
      const itemId = crypto.randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO op_prescription_items
        (id, prescriptionId, medicineName, dosage, route, frequency, duration, quantity, beforeAfterFood, instructions, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        itemId,
        prescriptionId,
        item.medicineName,
        item.dosage || null,
        item.route || null,
        item.frequency || null,
        item.duration || null,
        item.quantity || null,
        item.beforeAfterFood || null,
        item.instructions || null,
        now,
        now
      );
    }

    // Fetch updated prescription with items
    const updated = await prisma.$queryRaw<any[]>`
      SELECT 
        p.*,
        e.firstName as doctorFirstName,
        e.lastName as doctorLastName,
        e.employeeCode as doctorCode
      FROM op_prescriptions p
      LEFT JOIN employees e ON p.prescribedBy = e.id
      WHERE p.id = ${prescriptionId}
      LIMIT 1
    `;

    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM op_prescription_items
      WHERE prescriptionId = ${prescriptionId}
      ORDER BY createdAt ASC
    `;

    return NextResponse.json({
      success: true,
      data: { ...updated[0], items },
      message: 'Prescription updated successfully',
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation error', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error updating prescription:', error?.message || String(error));
    return NextResponse.json(
      { success: false, error: 'Failed to update prescription' },
      { status: 500 }
    );
  }
}

async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { prescriptionId: string } }
) {
  try {
    const { prescriptionId } = params;

    // Check if prescription exists and get visit status
    const existing = await prisma.$queryRaw<any[]>`
      SELECT p.*, v.status as visitStatus
      FROM op_prescriptions p
      INNER JOIN op_visits v ON p.opVisitId = v.id
      WHERE p.id = ${prescriptionId}
      LIMIT 1
    `;

    if (!existing || existing.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Prescription not found' },
        { status: 404 }
      );
    }

    // Don't allow deleting prescriptions for completed or cancelled visits
    if (existing[0].visitStatus === 'COMPLETED' || existing[0].visitStatus === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Cannot delete prescription for completed or cancelled visit' },
        { status: 400 }
      );
    }

    // Delete prescription (items will be deleted automatically due to CASCADE)
    await prisma.$executeRawUnsafe(
      'DELETE FROM op_prescriptions WHERE id = ?',
      prescriptionId
    );

    return NextResponse.json({
      success: true,
      message: 'Prescription deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting prescription:', error?.message || String(error));
    return NextResponse.json(
      { success: false, error: 'Failed to delete prescription' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
