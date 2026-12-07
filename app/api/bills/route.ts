import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { billQuerySchema } from '@/lib/validations/billing';
import { BillType } from 'prisma-client-custom';

// In-memory cache for bills list (10s TTL)
const billsCache = new Map<string, { data: any; expiry: number }>();

function invalidateBillsCache() {
  billsCache.clear();
}

async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const cacheKey = searchParams.toString();
    const now = Date.now();
    const cached = billsCache.get(cacheKey);
    if (cached && cached.expiry > now) {
      return NextResponse.json(cached.data);
    }

    const query = {
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
      type: searchParams.get('type') || undefined,
      status: searchParams.get('status') || undefined,
      patientId: searchParams.get('patientId') || undefined,
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
      search: searchParams.get('search') || undefined,
    };

    const validatedQuery = billQuerySchema.parse(query);
    const page = parseInt(validatedQuery.page);
    const limit = parseInt(validatedQuery.limit);
    const skip = (page - 1) * limit;

    const where: any = {};

    // Bill type filter
    if (validatedQuery.type) {
      where.billType = validatedQuery.type as BillType;
    }

    // Payment status filter
    if (validatedQuery.status) {
      where.paymentStatus = validatedQuery.status;
    }

    // Patient filter
    if (validatedQuery.patientId) {
      where.patientId = validatedQuery.patientId;
    }

    // Date range filter
    if (validatedQuery.from || validatedQuery.to) {
      where.billDate = {};
      if (validatedQuery.from) {
        const fromDate = new Date(validatedQuery.from);
        fromDate.setHours(0, 0, 0, 0);
        where.billDate.gte = fromDate;
      }
      if (validatedQuery.to) {
        const toDate = new Date(validatedQuery.to);
        toDate.setHours(23, 59, 59, 999);
        where.billDate.lte = toDate;
      }
    }

    // Search filter (bill number or patient name)
    if (validatedQuery.search) {
      where.OR = [
        { billNumber: { contains: validatedQuery.search, mode: 'insensitive' } },
        {
          patient: {
            OR: [
              { firstName: { contains: validatedQuery.search, mode: 'insensitive' } },
              { lastName: { contains: validatedQuery.search, mode: 'insensitive' } },
              { patientId: { contains: validatedQuery.search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    // Get bills with pagination
    // Type assertion needed until Prisma client is regenerated
    const [bills, total] = await Promise.all([
      prisma.bill.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          billDate: 'desc',
        },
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
          payments: {
            select: {
              id: true,
              amount: true,
              paymentDate: true,
            },
          },
          _count: {
            select: {
              items: true,
            },
          },
        },
      }),
      prisma.bill.count({ where }),
    ]);

    const payload = {
      success: true,
      data: bills,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };

    billsCache.set(cacheKey, { data: payload, expiry: now + 10000 });

    return NextResponse.json(payload);
  } catch (error: any) {
    console.error('Error fetching bills:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch bills' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
