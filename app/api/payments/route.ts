import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { paymentSchema, paymentQuerySchema } from '@/lib/validations/billing';
import { PaymentMode, BillType } from 'prisma-client-custom';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange, getHospitalTodayYMD } from '@/lib/utils/time';

// Generate unique payment ID: PAY-YYYYMMDD-XXXX
async function generatePaymentId(): Promise<string> {
  const hospitalTz = await getServerHospitalTimezone();
  const dateStr = getHospitalTodayYMD(hospitalTz).replace(/-/g, '');
  const prefix = `PAY-${dateStr}-`;

  // Find the last payment ID for today
  const lastPayment = await prisma.payment.findFirst({
    where: {
      paymentId: {
        startsWith: prefix,
      },
    },
    orderBy: {
      paymentId: 'desc',
    },
  });

  let sequence = 1;
  if (lastPayment) {
    const lastSequence = parseInt(lastPayment.paymentId.split('-')[2] || '0');
    sequence = lastSequence + 1;
  }

  const sequenceStr = sequence.toString().padStart(4, '0');
  return `${prefix}${sequenceStr}`;
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = paymentSchema.parse(body);

    // Verify bill exists
    // Type assertion needed until Prisma client is regenerated
    const bill = await prisma.bill.findUnique({
      where: { id: validatedData.billId },
      include: {
        payments: true,
      },
    });

    if (!bill) {
      return NextResponse.json(
        { success: false, error: 'Bill not found' },
        { status: 404 }
      );
    }

    // Calculate total paid amount (including this payment)
    const totalPaid = bill.payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    );
    const newTotalPaid = totalPaid + validatedData.amount;

    // Check if payment exceeds bill amount
    if (newTotalPaid > Number(bill.totalAmount)) {
      return NextResponse.json(
        {
          success: false,
          error: `Payment amount exceeds bill total. Remaining: ₹${Number(bill.totalAmount) - totalPaid}`,
        },
        { status: 400 }
      );
    }

    // Generate payment ID
    const paymentId = await generatePaymentId();

    // Create payment and update bill status in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create payment
      const payment = await tx.payment.create({
        data: {
          paymentId,
          billId: validatedData.billId,
          billType: validatedData.billType as BillType,
          paymentDate: new Date(),
          paymentMode: validatedData.paymentMode as PaymentMode,
          amount: validatedData.amount,
          transactionReference: validatedData.transactionReference || null,
          notes: validatedData.notes || null,
        },
      });

      // Update bill payment status
      let paymentStatus = 'pending';
      if (newTotalPaid >= Number(bill.totalAmount)) {
        paymentStatus = 'paid';
      } else if (newTotalPaid > 0) {
        paymentStatus = 'partial';
      }

      // Update bill
      // Type assertion needed until Prisma client is regenerated
      await (tx as any).bill.update({
        where: { id: validatedData.billId },
        data: {
          paymentStatus: paymentStatus,
          paymentMode: paymentStatus === 'paid' ? validatedData.paymentMode as PaymentMode : bill.paymentMode,
          // Update balance for IP bills
          ...(bill.billType === BillType.IP && {
            balanceAmount: Number(bill.totalAmount) - newTotalPaid,
          }),
        },
      });

      return payment;
    });

    // Fetch complete payment with bill details
    const completePayment = await prisma.payment.findUnique({
      where: { id: result.id },
      include: {
        bill: {
          include: {
            patient: {
              select: {
                id: true,
                patientId: true,
                firstName: true,
                lastName: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    invalidatePaymentsCache();

    return NextResponse.json({
      success: true,
      data: completePayment,
      message: 'Payment recorded successfully',
    });
  } catch (error: any) {
    console.error('Error creating payment:', error);
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation error', details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to record payment' },
      { status: 500 }
    );
  }
}

// In-memory cache for payments (10s TTL)
const paymentsCache = new Map<string, { data: any; expiry: number }>();

function invalidatePaymentsCache() {
  paymentsCache.clear();
}

async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const cacheKey = searchParams.toString();
    const now = Date.now();
    const cached = paymentsCache.get(cacheKey);
    if (cached && cached.expiry > now) {
      return NextResponse.json(cached.data);
    }

    const query = {
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
      mode: searchParams.get('mode') || undefined,
      type: searchParams.get('type') || undefined,
      billId: searchParams.get('billId') || undefined,
    };

    const validatedQuery = paymentQuerySchema.parse(query);
    const page = parseInt(validatedQuery.page);
    const limit = parseInt(validatedQuery.limit);
    const skip = (page - 1) * limit;

    const where: any = {};

    // Date range filter (in Hospital Timezone)
    if (validatedQuery.from || validatedQuery.to) {
      const hospitalTz = await getServerHospitalTimezone();
      where.paymentDate = {};
      if (validatedQuery.from) {
        where.paymentDate.gte = getHospitalDayRange(validatedQuery.from, hospitalTz).start;
      }
      if (validatedQuery.to) {
        where.paymentDate.lte = getHospitalDayRange(validatedQuery.to, hospitalTz).end;
      }
    }

    // Payment mode filter
    if (validatedQuery.mode) {
      where.paymentMode = validatedQuery.mode;
    }

    // Bill type filter
    if (validatedQuery.type) {
      where.billType = validatedQuery.type;
    }

    // Bill ID filter
    if (validatedQuery.billId) {
      where.billId = validatedQuery.billId;
    }

    // Get payments with pagination
    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          paymentDate: 'desc',
        },
        include: {
          bill: {
            include: {
              patient: {
                select: {
                  id: true,
                  patientId: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                },
              },
            },
          },
        },
      }),
      prisma.payment.count({ where }),
    ]);

    const payload = {
      success: true,
      data: payments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };

    paymentsCache.set(cacheKey, { data: payload, expiry: now + 10000 });

    return NextResponse.json(payload);
  } catch (error: any) {
    console.error('Error fetching payments:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch payments' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']);
