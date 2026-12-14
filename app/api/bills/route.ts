import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { billQuerySchema } from '@/lib/validations/billing';
import { BillType } from 'prisma-client-custom';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const cacheKey = `bills:list:${searchParams.toString()}`;
    const forceFresh = searchParams.get('fresh') === 'true';

    const payload = await serverCache.getOrSet(cacheKey, async () => {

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
    const page = Math.max(1, parseInt(validatedQuery.page));
    const limit = Math.min(Math.max(1, parseInt(validatedQuery.limit)), 100);
    const skip = (page - 1) * limit;
    const cursor = searchParams.get('cursor')?.trim() || undefined;
    const skipCount = searchParams.get('skipCount') === 'true';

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

    // Date range filter (in Hospital Timezone)
    if (validatedQuery.from || validatedQuery.to) {
      const hospitalTz = await getServerHospitalTimezone();
      where.billDate = {};
      if (validatedQuery.from) {
        where.billDate.gte = getHospitalDayRange(validatedQuery.from, hospitalTz).start;
      }
      if (validatedQuery.to) {
        where.billDate.lte = getHospitalDayRange(validatedQuery.to, hospitalTz).end;
      }
    }

    // Search filter (bill number or patient UHID/name prefix — index-friendly on 10M+ rows)
    const searchStr = validatedQuery.search?.trim();
    if (searchStr) {
      where.OR = [
        { billNumber: { startsWith: searchStr } },
        {
          patient: {
            OR: [
              { patientId: { startsWith: searchStr } },
              { firstName: { startsWith: searchStr } },
              { lastName: { startsWith: searchStr } },
            ],
          },
        },
      ];
    }

    // Get bills with pagination (supports keyset cursor & optional skipCount)
    const [bills, total] = await Promise.all([
      prisma.bill.findMany({
        where,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : { skip }),
        take: limit,
        orderBy: [
          { billDate: 'desc' },
          { id: 'desc' },
        ],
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
            select: {
              id: true,
              visitDate: true,
              tokenNumber: true,
              visitType: true,
              status: true,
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
            select: {
              id: true,
              admissionDate: true,
              dischargeDate: true,
              status: true,
              roomNumber: true,
              bedNumber: true,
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
      skipCount ? Promise.resolve(-1) : prisma.bill.count({ where }),
    ]);

    const nextCursor = bills.length === limit ? bills[bills.length - 1]?.id ?? null : null;

    return {
      success: true,
      data: bills,
      pagination: {
        page,
        limit,
        total,
        totalPages: total >= 0 ? Math.ceil(total / limit) : null,
        nextCursor,
      },
    };
    }, { freshTtlMs: 20_000, staleTtlMs: 180_000, forceFresh });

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
