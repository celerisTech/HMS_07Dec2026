import { withAuth } from '@/lib/api-auth';
//app\api\billing\op\route.ts
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { opBillSchema } from '@/lib/validations/billing';
import { BillType, PaymentMode } from 'prisma-client-custom';

// Generate unique bill number: OPB-YYYYMMDD-XXXX
async function generateBillNumber(): Promise<string> {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
  const prefix = `OPB-${dateStr}-`;

  // Find the last bill number for today using raw SQL to avoid enum issues
  const lastBillResult = await prisma.$queryRaw<any[]>`
    SELECT billNumber FROM bills 
    WHERE billNumber LIKE ${prefix + '%'}
    ORDER BY billNumber DESC
    LIMIT 1
  `;

  const lastBill = lastBillResult && lastBillResult.length > 0 ? lastBillResult[0] : null;

  let sequence = 1;
  if (lastBill) {
    const lastSequence = parseInt(lastBill.billNumber.split('-')[2] || '0');
    sequence = lastSequence + 1;
  }

  const sequenceStr = sequence.toString().padStart(4, '0');
  return `${prefix}${sequenceStr}`;
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = opBillSchema.parse(body);

    // Verify visit exists
    // Type assertion needed until Prisma client is regenerated
    const visit = await prisma.oPVisit.findUnique({
      where: { id: validatedData.visitId },
      include: {
        patient: true,
        doctor: true,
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

    // Create bill with items in a transaction
    // Use raw SQL since Prisma client doesn't recognize new fields yet
    const bill = await prisma.$transaction(async (tx) => {
      // Generate UUID for bill
      const billId = crypto.randomUUID();
      const billDate = new Date();
      const discountPercentValue = validatedData.discountPercent || null;

      // Ensure paymentMode is a valid enum value or null
      let paymentModeValue: string | null = null;
      if (validatedData.paymentMode) {
        // Validate that paymentMode matches enum values (already validated by Zod)
        paymentModeValue = String(validatedData.paymentMode);
      }

      // Insert bill using raw SQL with proper enum handling
      const paymentStatusValue = paymentModeValue ? 'paid' : 'pending';

      // Use $executeRawUnsafe with proper SQL formatting for enum
      // MySQL enum values are stored as strings, so we quote them
      const paymentModeSQL = paymentModeValue ? `'${paymentModeValue.replace(/'/g, "''")}'` : 'NULL';
      const discountPercentSQL = discountPercentValue !== null ? discountPercentValue.toString() : 'NULL';
      const billDateStr = billDate.toISOString().slice(0, 19).replace('T', ' ');

      const prescriptionIdSQL = body.prescriptionId ? `'${body.prescriptionId}'` : 'NULL';

      await tx.$executeRawUnsafe(`
        INSERT INTO bills (
          id, billNumber, billType, patientId, opVisitId, prescriptionId, billDate,
          subtotal, discountAmount, discountPercent, cgstPercent, cgstAmount,
          sgstPercent, sgstAmount, gstAmount, totalAmount, netAmount,
          paymentStatus, paymentMode, createdAt, updatedAt
        ) VALUES (
          '${billId}', '${billNumber}', 'OP', '${visit.patientId}', '${validatedData.visitId}', ${prescriptionIdSQL}, '${billDateStr}',
          ${subtotal}, ${discountAmount}, ${discountPercentSQL}, ${cgstPercent}, ${cgstAmount},
          ${sgstPercent}, ${sgstAmount}, ${gstAmount}, ${totalAmount}, ${netAmount},
          '${paymentStatusValue}', ${paymentModeSQL}, '${billDateStr}', '${billDateStr}'
        )
      `);

      // Create bill items
      for (const item of validatedData.items) {
        const itemId = crypto.randomUUID();
        await tx.$executeRaw`
          INSERT INTO bill_items (id, billId, description, quantity, unitPrice, amount, createdAt)
          VALUES (${itemId}, ${billId}, ${item.description}, ${item.quantity}, ${item.unitPrice}, ${item.amount}, ${billDate})
        `;
      }

      // Return bill object structure
      return {
        id: billId,
        billNumber,
        billType: BillType.OP,
        patientId: visit.patientId,
        opVisitId: validatedData.visitId,
        billDate,
        subtotal,
        discountAmount,
        discountPercent: discountPercentValue,
        cgstPercent,
        cgstAmount,
        sgstPercent,
        sgstAmount,
        gstAmount,
        totalAmount,
        netAmount,
        paymentStatus: validatedData.paymentMode ? 'paid' : 'pending',
        paymentMode: paymentModeValue,
        createdAt: billDate,
        updatedAt: billDate,
      };
    });

    // Fetch complete bill with items using raw SQL
    const billData = await prisma.$queryRaw<any[]>`
      SELECT * FROM bills WHERE id = ${bill.id}
    `;

    const billRecord = billData[0];

    // Fetch items
    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM bill_items WHERE billId = ${bill.id}
    `;

    // Fetch patient and visit details separately
    const patient = await prisma.patient.findUnique({
      where: { id: bill.patientId },
      select: {
        id: true,
        patientId: true,
        firstName: true,
        lastName: true,
        phone: true,
      },
    });

    // Type assertion needed for opVisit
    const opVisitData = await prisma.oPVisit.findUnique({
      where: { id: bill.opVisitId },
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
    });

    const completeBill = {
      ...billRecord,
      items: items,
      patient: patient,
      opVisit: opVisitData,
    };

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
