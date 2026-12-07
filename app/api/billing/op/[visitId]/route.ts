import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { visitId: string } }
) {
  try {
    const { visitId } = params;

    // Find bill for this visit using raw SQL
    const billData = await prisma.$queryRaw<any[]>`
      SELECT * FROM bills WHERE opVisitId = ${visitId} LIMIT 1
    `;

    if (!billData || billData.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Bill not found for this visit' },
        { status: 404 }
      );
    }

    const billRecord = billData[0];

    // Fetch items
    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM bill_items WHERE billId = ${billRecord.id}
    `;

    // Fetch patient
    const patient = await prisma.patient.findUnique({
      where: { id: billRecord.patientId },
      select: {
        id: true,
        patientId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
      },
    });

    // Fetch OP visit with doctor
    // Type assertion needed until Prisma client is regenerated
    const opVisit = await prisma.oPVisit.findUnique({
      where: { id: billRecord.opVisitId },
      include: {
        doctor: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            specialization: true,
            employeeCode: true,
          },
        },
      },
    });

    // Fetch payments
    const payments = await prisma.$queryRaw<any[]>`
      SELECT * FROM payments WHERE billId = ${billRecord.id} ORDER BY paymentDate DESC
    `;

    // Combine all data
    const bill = {
      ...billRecord,
      items: items,
      patient: patient,
      opVisit: opVisit,
      payments: payments,
    };

    return NextResponse.json({
      success: true,
      data: bill,
    });
  } catch (error: any) {
    console.error('Error fetching OP bill:', error?.message || String(error));
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch OP bill' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
