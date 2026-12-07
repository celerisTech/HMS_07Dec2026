import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { admissionId: string } }
) {
  try {
    const { admissionId } = params;

    // Find bill for this admission
    // Type assertion needed until Prisma client is regenerated
    const bill = await prisma.bill.findFirst({
      where: {
        admissionId: admissionId,
        billType: 'IP',
        NOT: { billNumber: { startsWith: 'INV-' } },
      },
      include: {
        items: true,
        patient: {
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
        },
        admission: {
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
        },
        payments: {
          orderBy: {
            paymentDate: 'desc',
          },
        },
      },
    });

    if (!bill) {
      return NextResponse.json(
        { success: false, error: 'Bill not found for this admission' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: bill,
    });
  } catch (error: any) {
    console.error('Error fetching IP bill:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch IP bill' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
