import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

async function _hms_POST(
  request: NextRequest,
  { params }: { params: { prescriptionId: string } }
) {
  try {
    const { prescriptionId } = params;

    const existing = await prisma.$queryRaw<any[]>`
      SELECT p.id, p.opVisitId, p.status, p.sentAt
      FROM op_prescriptions p
      WHERE p.id = ${prescriptionId}
      LIMIT 1
    `;

    if (!existing || existing.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Prescription not found' },
        { status: 404 }
      );
    }

    const now = new Date();

    await prisma.$executeRawUnsafe(
      `UPDATE op_prescriptions 
       SET status = 'SENT', sentAt = ?, updatedAt = ?
       WHERE id = ?`,
      now,
      now,
      prescriptionId
    );

    return NextResponse.json({
      success: true,
      message: 'Prescription sent to Hospital Pharmacy successfully',
      data: {
        id: prescriptionId,
        status: 'SENT',
        sentAt: now.toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error sending prescription to pharmacy:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to send prescription to pharmacy',
      },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
