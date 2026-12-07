import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Fetch bill using raw SQL
    const billData = await prisma.$queryRaw<any[]>`
      SELECT * FROM bills WHERE id = ${id} LIMIT 1
    `;

    if (!billData || billData.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Bill not found' },
        { status: 404 }
      );
    }

    const billRecord = billData[0];

    // Fetch items
    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM bill_items WHERE billId = ${id}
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

    // Fetch OP visit if exists
    let opVisit = null;
    if (billRecord.opVisitId) {
      // Type assertion needed until Prisma client is regenerated
      opVisit = await prisma.oPVisit.findUnique({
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
    }

    // Fetch admission if exists
    let admission = null;
    if (billRecord.admissionId) {
      admission = await prisma.admission.findUnique({
        where: { id: billRecord.admissionId },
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
    }

    // Fetch payments
    const payments = await prisma.$queryRaw<any[]>`
      SELECT * FROM payments WHERE billId = ${id} ORDER BY paymentDate DESC
    `;

    // Combine all data
    const bill = {
      ...billRecord,
      items: items,
      patient: patient,
      opVisit: opVisit,
      admission: admission,
      payments: payments,
    };

    return NextResponse.json({
      success: true,
      data: bill,
    });
  } catch (error: any) {
    console.error('Error fetching bill:', error?.message || String(error));
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch bill' },
      { status: 500 }
    );
  }
}

async function _hms_PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    // Verify bill exists using raw SQL
    const existingBillData = await prisma.$queryRaw<any[]>`
      SELECT * FROM bills WHERE id = ${id} LIMIT 1
    `;

    if (!existingBillData || existingBillData.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Bill not found' },
        { status: 404 }
      );
    }

    const existingBill = existingBillData[0];

    // Only allow updating discount if bill is not paid
    if (existingBill.paymentStatus === 'paid') {
      return NextResponse.json(
        { success: false, error: 'Cannot update paid bill' },
        { status: 400 }
      );
    }

    // Update bill
    const updateData: any = {};

    if (body.discountAmount !== undefined) {
      updateData.discountAmount = body.discountAmount;
    }
    if (body.discountPercent !== undefined) {
      updateData.discountPercent = body.discountPercent;
    }
    if (body.paymentStatus !== undefined) {
      updateData.paymentStatus = body.paymentStatus;
    }

    // Recalculate if discount changed
    if (body.discountAmount !== undefined || body.discountPercent !== undefined) {
      const subtotal = Number(existingBill.subtotal);
      let discountAmount = body.discountAmount ?? existingBill.discountAmount;
      
      if (body.discountPercent !== undefined) {
        discountAmount = (subtotal * body.discountPercent) / 100;
      }

      const amountAfterDiscount = subtotal - Number(discountAmount);
      const cgstAmount = (amountAfterDiscount * Number(existingBill.cgstPercent)) / 100;
      const sgstAmount = (amountAfterDiscount * Number(existingBill.sgstPercent)) / 100;
      const gstAmount = cgstAmount + sgstAmount;
      const totalAmount = amountAfterDiscount + gstAmount;

      updateData.discountAmount = discountAmount;
      updateData.cgstAmount = cgstAmount;
      updateData.sgstAmount = sgstAmount;
      updateData.gstAmount = gstAmount;
      updateData.totalAmount = totalAmount;
      updateData.netAmount = totalAmount;

      // Recalculate balance for IP bills
      if (existingBill.billType === 'IP' && existingBill.advancePaid) {
        updateData.balanceAmount = totalAmount - Number(existingBill.advancePaid);
      }
    }

    // Update bill using raw SQL with parameterized query
    const updateTime = new Date();
    
    // Build update query with Prisma's tagged template
    if (Object.keys(updateData).length > 0) {
      const setClauses: string[] = [];
      const values: any[] = [];
      
      if (updateData.discountAmount !== undefined) {
        setClauses.push('discountAmount = ?');
        values.push(updateData.discountAmount);
      }
      if (updateData.discountPercent !== undefined) {
        setClauses.push('discountPercent = ?');
        values.push(updateData.discountPercent);
      }
      if (updateData.cgstAmount !== undefined) {
        setClauses.push('cgstAmount = ?');
        values.push(updateData.cgstAmount);
      }
      if (updateData.sgstAmount !== undefined) {
        setClauses.push('sgstAmount = ?');
        values.push(updateData.sgstAmount);
      }
      if (updateData.gstAmount !== undefined) {
        setClauses.push('gstAmount = ?');
        values.push(updateData.gstAmount);
      }
      if (updateData.totalAmount !== undefined) {
        setClauses.push('totalAmount = ?');
        values.push(updateData.totalAmount);
      }
      if (updateData.netAmount !== undefined) {
        setClauses.push('netAmount = ?');
        values.push(updateData.netAmount);
      }
      if (updateData.balanceAmount !== undefined) {
        setClauses.push('balanceAmount = ?');
        values.push(updateData.balanceAmount);
      }
      if (updateData.paymentStatus !== undefined) {
        setClauses.push('paymentStatus = ?');
        values.push(updateData.paymentStatus);
      }
      
      setClauses.push('updatedAt = ?');
      values.push(updateTime);
      values.push(id);

      await prisma.$executeRawUnsafe(
        `UPDATE bills SET ${setClauses.join(', ')} WHERE id = ?`,
        ...values
      );
    }

    // Fetch updated bill with related data
    const updatedBillData = await prisma.$queryRaw<any[]>`
      SELECT * FROM bills WHERE id = ${id} LIMIT 1
    `;

    const updatedBillRecord = updatedBillData[0];

    // Fetch items
    const items = await prisma.$queryRaw<any[]>`
      SELECT * FROM bill_items WHERE billId = ${id}
    `;

    // Fetch patient
    const patient = await prisma.patient.findUnique({
      where: { id: updatedBillRecord.patientId },
      select: {
        id: true,
        patientId: true,
        firstName: true,
        lastName: true,
        phone: true,
      },
    });

    const updatedBill = {
      ...updatedBillRecord,
      items: items,
      patient: patient,
    };

    return NextResponse.json({
      success: true,
      data: updatedBill,
      message: 'Bill updated successfully',
    });
  } catch (error: any) {
    console.error('Error updating bill:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update bill' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
