import { withAuth } from '@/lib/api-auth';
//app\api\op\visits\[id]\prescriptions\route.ts
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { opPrescriptionSchema } from '@/lib/validations/prescription';
import { invalidateCacheForApiPath } from '@/lib/services/server-cache.service';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Verify OP visit exists and get patientId
    const visit = await prisma.oPVisit.findUnique({
      where: { id },
      select: {
        id: true,
        patientId: true
      },
    });

    if (!visit) {
      return NextResponse.json(
        { success: false, error: 'OP visit not found' },
        { status: 404 }
      );
    }

    // Fetch all prescriptions for the patient, ordered by current visit first, then date
    const prescriptions = await prisma.$queryRaw<any[]>`
      SELECT 
        p.id,
        p.opVisitId,
        p.generalInstructions,
        p.imageUrl,
        p.prescribedBy,
        p.status,
        p.sentAt,
        p.createdAt,
        p.updatedAt,
        e.firstName as doctorFirstName,
        e.lastName as doctorLastName,
        e.employeeCode as doctorCode,
        v.visitDate,
        v.status as visitStatus,
        b.id as billId,
        b.billNumber
      FROM op_prescriptions p
      LEFT JOIN employees e ON p.prescribedBy = e.id
      INNER JOIN op_visits v ON p.opVisitId = v.id
      LEFT JOIN bills b ON b.prescriptionId = p.id
      WHERE v.patientId = ${visit.patientId}
      ORDER BY 
        CASE WHEN p.opVisitId = ${id} THEN 0 ELSE 1 END,
        p.createdAt DESC
    `;

    // Fetch items for each prescription
    const prescriptionsWithItems = await Promise.all(
      prescriptions.map(async (prescription) => {
        const items = await prisma.oPPrescriptionItem.findMany({
          where: { prescriptionId: prescription.id },
          orderBy: { createdAt: 'asc' }
        });
        return { ...prescription, items };
      })
    );
    return NextResponse.json({
      success: true,
      data: prescriptionsWithItems,
    });
  } catch (error: any) {
    console.error('Error fetching prescriptions:', error?.message || String(error));
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch prescriptions',
        details: error?.message || 'Unknown error'
      },
      { status: 500 }
    );
  }
}

async function _hms_POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    // Validate OP visit exists
    const visit = await prisma.oPVisit.findUnique({
      where: { id },
      select: { id: true, status: true, doctorId: true },
    });

    if (!visit) {
      return NextResponse.json(
        { success: false, error: 'OP visit not found' },
        { status: 404 }
      );
    }

    // Don't allow adding prescriptions to completed or cancelled visits
    if (visit.status === 'COMPLETED' || visit.status === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: 'Cannot add prescription to completed or cancelled visit' },
        { status: 400 }
      );
    }

    // Validate prescription data - User requested to remove validation
    // const validatedData = opPrescriptionSchema.parse(body);
    const validatedData = body;

    // Create prescription using raw SQL
    const prescriptionId = crypto.randomUUID();
    const now = new Date();
    const isSent = body.sentToPharmacy === true || body.actionType === 'send';
    const status = isSent ? 'SENT' : (body.status || 'DRAFT');
    const sentAt = isSent ? now : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO op_prescriptions 
      (id, opVisitId, generalInstructions, imageUrl, prescribedBy, status, sentAt, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      prescriptionId,
      id,
      validatedData.generalInstructions || null,
      body.imageUrl || null, // Allow setting image URL on create
      visit.doctorId,
      status,
      sentAt,
      now,
      now
    );

    // Create prescription items in a single batch insert, normalizing route to PrescriptionRoute enum
    const normalizePrescriptionRoute = (route?: string | null) => {
      if (!route) return null;
      const r = String(route).trim().toUpperCase();
      if (r === 'PO' || r === 'ORAL') return 'ORAL';
      if (r === 'IV' || r === 'IM' || r === 'SC' || r === 'TOPICAL' || r === 'INHALATION' || r === 'OTHER') return r;
      if (r === 'INH' || r === 'NEB') return 'INHALATION';
      if (r === 'TOP' || r === 'LA') return 'TOPICAL';
      return 'OTHER';
    };

    const itemsToCreate = Array.isArray(validatedData.items) ? validatedData.items : [];
    if (itemsToCreate.length > 0) {
      const placeholders = itemsToCreate.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
      const values: any[] = [];
      for (const item of itemsToCreate) {
        values.push(
          crypto.randomUUID(),
          prescriptionId,
          item.medicineName,
          item.dosage || null,
          normalizePrescriptionRoute(item.route),
          item.frequency || null,
          item.duration || null,
          item.quantity || null,
          item.beforeAfterFood || null,
          item.instructions || null,
          now,
          now
        );
      }
      await prisma.$executeRawUnsafe(
        `INSERT INTO op_prescription_items
        (id, prescriptionId, medicineName, dosage, route, frequency, duration, quantity, beforeAfterFood, instructions, createdAt, updatedAt)
        VALUES ${placeholders}`,
        ...values
      );
    }

    // Fetch created prescription with items
    const prescription = await prisma.$queryRaw<any[]>`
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

    invalidateCacheForApiPath(`/api/op/visits/${id}/prescriptions`);

    return NextResponse.json({
      success: true,
      data: { ...prescription[0], items },
      message: 'Prescription added successfully',
    }, { status: 201 });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation error', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error creating prescription:', error?.message || String(error));
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create prescription',
        details: error?.message || 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
