import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { ipBillSchema } from '@/lib/validations/billing';
import { BillType, PaymentMode } from 'prisma-client-custom';
import { getNextSequenceValue } from '@/lib/services/sequence.service';

// Generate continuous sequential IP bill number across days: IP000001, IP000002, ...
async function generateBillNumber(): Promise<string> {
  const prefix = 'IP';

  const sequence = await getNextSequenceValue('IP-BILL', async () => {
    const recentBills = await prisma.bill.findMany({
      where: { billNumber: { startsWith: prefix } },
      orderBy: { createdAt: 'desc' },
      select: { billNumber: true },
      take: 100,
    });
    let maxNum = 0;
    for (const b of recentBills) {
      const match = b.billNumber.match(/^IP(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    }
    return maxNum;
  });

  const sequenceStr = sequence.toString().padStart(6, '0');
  return `${prefix}${sequenceStr}`;
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = ipBillSchema.parse(body);

    // Verify admission exists (lean doctor select excludes photoUrl LongText)
    const admission = await prisma.admission.findUnique({
      where: { id: validatedData.admissionId },
      include: {
        patient: true,
        doctor: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            specialization: true,
          },
        },
      },
    });

    if (!admission) {
      return NextResponse.json(
        { success: false, error: 'Admission not found' },
        { status: 404 }
      );
    }

    // Check if bill already exists for this admission
    // Type assertion needed until Prisma client is regenerated
    const existingBill = await prisma.bill.findFirst({
      where: {
        admissionId: validatedData.admissionId,
        billType: BillType.IP,
        NOT: { billNumber: { startsWith: 'INV-' } },
      },
    });

    if (existingBill) {
      return NextResponse.json(
        { success: false, error: 'Bill already exists for this admission' },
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

    // Calculate balance (total - advance)
    const advancePaid = validatedData.advancePaid || 0;
    const balanceAmount = totalAmount - advancePaid;
    const netAmount = totalAmount;

    // Generate bill number
    const billNumber = await generateBillNumber();

    // Determine payment status
    let paymentStatus = 'pending';
    if (balanceAmount <= 0) {
      paymentStatus = 'paid';
    } else if (advancePaid > 0) {
      paymentStatus = 'partial';
    }

    // Create bill with items in a transaction
    const bill = await prisma.$transaction(async (tx) => {
      // Type assertion needed until Prisma client is regenerated
      const newBill = await (tx as any).bill.create({
        data: {
          billNumber,
          billType: BillType.IP,
          patientId: admission.patientId,
          admissionId: validatedData.admissionId,
          billDate: new Date(),
          subtotal: subtotal,
          discountAmount: discountAmount,
          discountPercent: validatedData.discountPercent || null,
          cgstPercent: cgstPercent,
          cgstAmount: cgstAmount,
          sgstPercent: sgstPercent,
          sgstAmount: sgstAmount,
          gstAmount: gstAmount,
          totalAmount: totalAmount,
          advancePaid: advancePaid,
          balanceAmount: balanceAmount,
          netAmount: netAmount,
          paymentStatus: paymentStatus,
          paymentMode: validatedData.paymentMode || null,
        },
      });

      // Create bill items
      await tx.billItem.createMany({
        data: validatedData.items.map((item) => ({
          billId: newBill.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
        })),
      });

      // Mark other pending requests for this admission/patient as MERGED
      // This prevents double-billing for diagnostics/meds already in this consolidated bill
      await (tx as any).cashierPaymentRequest.updateMany({
        where: {
          OR: [
            { admissionId: validatedData.admissionId },
            {
              patientId: admission.patientId,
              requestType: { in: ['DIAGNOSTIC', 'MEDICATION', 'ADMISSION_ADVANCE'] }
            }
          ],
          status: 'PENDING',
        },
        data: {
          status: 'MERGED',
          notes: `Merged into consolidated IP bill ${billNumber}`
        }
      });

      // Mark all pending diagnostic orders for this person as PAID
      // This allows technicians to process tests included in this consolidated bill
      await (tx as any).diagnosticOrder.updateMany({
        where: {
          OR: [
            { admissionId: validatedData.admissionId },
            { patientId: admission.patientId }
          ],
          status: 'PENDING_PAYMENT'
        },
        data: {
          status: 'PAID'
        }
      });

      // Create Cashier Payment Request for the balance amount
      if (balanceAmount > 0) {
        // Generate Request Number (similar to cashier API)
        const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
        const requestNumber = `REQ-IP-${dateStr}-${randomStr}`;

        await (tx as any).cashierPaymentRequest.create({
          data: {
            requestNumber,
            requestType: 'IP_BILL',
            patientId: admission.patientId,
            patientName: `${admission.patient.firstName} ${admission.patient.lastName}`,
            admissionId: validatedData.admissionId,
            amount: balanceAmount,
            status: 'PENDING',
            requestedBy: 'SYSTEM',
            notes: `Final Bill for Admission ${admission.id}. Total: ₹${totalAmount.toFixed(2)}, Advance: ₹${advancePaid.toFixed(2)}`,
            invoiceNumber: billNumber
          }
        });
      }

      return newBill;
    });

    // Fetch complete bill with items
    // Type assertion needed until Prisma client is regenerated
    const completeBill = await prisma.bill.findUnique({
      where: { id: bill.id },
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
        admission: {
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

    return NextResponse.json({
      success: true,
      data: completeBill,
      message: 'IP bill created successfully',
    });
  } catch (error: any) {
    console.error('Error creating IP bill:', error);
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation error', details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create IP bill' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT', 'FRONT_DESK', 'RECEPTIONIST']);
