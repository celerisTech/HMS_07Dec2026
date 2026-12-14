import { withAuth } from '@/lib/api-auth';
//app\api\billing\op\route.ts
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { opBillSchema } from '@/lib/validations/billing';
import { BillType, PaymentMode } from 'prisma-client-custom';
import { getNextSequenceValue } from '@/lib/services/sequence.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalTodayYMD } from '@/lib/utils/time';

// Generate unique bill number: OPB-YYYYMMDD-XXXX
async function generateBillNumber(): Promise<string> {
  const hospitalTz = await getServerHospitalTimezone();
  const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
  const prefix = `OPB-${dateStr}-`;

  const sequence = await getNextSequenceValue(`OPB-${dateStr}`, async () => {
    const lastBill = await prisma.bill.findFirst({
      where: { billNumber: { startsWith: prefix } },
      orderBy: { billNumber: 'desc' },
      select: { billNumber: true },
    });
    const lastSequence = lastBill ? parseInt(lastBill.billNumber.split('-')[2] || '0', 10) : 0;
    return !isNaN(lastSequence) ? lastSequence : 0;
  });

  const sequenceStr = sequence.toString().padStart(4, '0');
  return `${prefix}${sequenceStr}`;
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = opBillSchema.parse(body);

    // Verify visit exists with lean projections (excludes Employee.photoUrl LongText)
    const visit = await prisma.oPVisit.findUnique({
      where: { id: validatedData.visitId },
      select: {
        id: true,
        patientId: true,
      },
    });

    if (!visit) {
      return NextResponse.json(
        { success: false, error: 'OP visit not found' },
        { status: 404 }
      );
    }

    // Check if bill already exists
    // If prescription specific, check for that prescription
    // If general visit bill, check for general bill (prescriptionId IS NULL)
    let existingBillResult;

    if (body.prescriptionId) {
      existingBillResult = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bills WHERE prescriptionId = ${body.prescriptionId} LIMIT 1
      `;
    } else {
      existingBillResult = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bills WHERE opVisitId = ${validatedData.visitId} AND prescriptionId IS NULL LIMIT 1
      `;
    }

    if (existingBillResult && existingBillResult.length > 0) {
      return NextResponse.json(
        { success: false, error: body.prescriptionId ? 'Bill already exists for this prescription' : 'General bill already exists for this visit' },
        { status: 400 }
      );
    }

    // Calculate subtotal from items
    const subtotal = validatedData.items.reduce(
      (sum, item) => sum + Number(item.amount),
      0
    );

    // Calculate discount
    let discountAmount = validatedData.discountAmount;
    if (validatedData.discountPercent) {
      discountAmount = (subtotal * validatedData.discountPercent) / 100;
    }

    const amountAfterDiscount = subtotal - discountAmount;

    // Calculate GST (CGST 9% + SGST 9% = 18% total)
    const cgstPercent = 9;
    const sgstPercent = 9;
    const cgstAmount = (amountAfterDiscount * cgstPercent) / 100;
    const sgstAmount = (amountAfterDiscount * sgstPercent) / 100;
    const gstAmount = cgstAmount + sgstAmount;

    // Calculate total
    const totalAmount = amountAfterDiscount + gstAmount;
    const netAmount = totalAmount;

    // Generate bill number
    const billNumber = await generateBillNumber();

    // Create bill and items in a single parameterized Prisma transaction (zero SQL injection & batch createMany)
    const bill = await prisma.$transaction(async (tx) => {
      const paymentModeValue = validatedData.paymentMode ? (validatedData.paymentMode as PaymentMode) : null;
      const paymentStatusValue = paymentModeValue ? 'paid' : 'pending';

      const newBill = await tx.bill.create({
        data: {
          billNumber,
          billType: BillType.OP,
          patientId: visit.patientId,
          opVisitId: validatedData.visitId,
          prescriptionId: body.prescriptionId || null,
          billDate: new Date(),
          subtotal,
          discountAmount,
          discountPercent: validatedData.discountPercent || null,
          cgstPercent,
          cgstAmount,
          sgstPercent,
          sgstAmount,
          gstAmount,
          totalAmount,
          netAmount,
          paymentStatus: paymentStatusValue,
          paymentMode: paymentModeValue,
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
            },
          },
          opVisit: {
            include: {
              doctor: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  specialization: true,
                },
              },
            },
          },
        },
      });

      if (validatedData.items.length > 0) {
        await tx.billItem.createMany({
          data: validatedData.items.map((item) => ({
            billId: newBill.id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            amount: item.amount,
          })),
        });
      }

      const createdItems = await tx.billItem.findMany({
        where: { billId: newBill.id },
      });

      return {
        ...newBill,
        items: createdItems,
      };
    });

    const completeBill = bill;

    return NextResponse.json({
      success: true,
      data: completeBill,
      message: 'OP bill created successfully',
    });
  } catch (error: any) {
    console.error('Error creating OP bill:', error);
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation error', details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create OP bill' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT', 'FRONT_DESK', 'RECEPTIONIST']);
