import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(request: Request) {
  try {
    if (!prisma) {
      throw new Error('Prisma client not initialized');
    }

    const { searchParams } = new URL(request.url);
    const forceFresh = searchParams.get('fresh') === 'true';

    if (!forceFresh) {
      const cached = ipServerCache.getIpStats();
      if (cached) return NextResponse.json(cached);
    }


    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    // Run independent database queries in parallel
    const [
      activeAdmissions,
      wards,
      recentAdmissionsCount,
      dischargesThisWeek,
      dischargedPatients
    ] = await Promise.all([
      // 1. Active admissions (lean select)
      prisma.admission.findMany({
        where: {
          status: 'admitted'
        },
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              phone: true,
              gender: true,
              age: true,
              bloodGroup: true,
            }
          },
          doctor: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              specialization: true,
            }
          },
          bills: {
            select: {
              id: true,
              totalAmount: true,
              discountAmount: true,
              advancePaid: true,
              balanceAmount: true,
              netAmount: true,
              paymentStatus: true
            }
          },
          cashierRequests: {
            where: {
              requestType: 'ADMISSION_ADVANCE',
              status: 'PAID'
            },
            select: {
              id: true,
              amount: true,
              status: true
            }
          }
        },
        orderBy: {
          admissionDate: 'desc'
        }
      }),

      // 2. Wards layout
      prisma.ward.findMany({
        include: {
          rooms: {
            include: {
              beds: true
            }
          }
        }
      }),

      // 3. Recent admissions (last 7 days)
      prisma.admission.count({
        where: {
          admissionDate: {
            gte: weekAgo
          }
        }
      }),

      // 4. Discharges this week
      prisma.admission.count({
        where: {
          status: 'discharged',
          dischargeDate: {
            gte: weekAgo
          }
        }
      }),

      // 5. Length of stay sample
      prisma.admission.findMany({
        where: {
          status: 'discharged',
          dischargeDate: {
            not: null
          }
        },
        select: {
          admissionDate: true,
          dischargeDate: true
        },
        take: 50,
        orderBy: {
          dischargeDate: 'desc'
        }
      })
    ]);

    // Create a lookup map for wards by room number
    const wardLookup = new Map();
    wards.forEach(ward => {
      ward.rooms.forEach(room => {
        wardLookup.set(room.roomNumber, {
          ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
          room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType }
        });
        room.beds.forEach(bed => {
          wardLookup.set(`${room.roomNumber}-${bed.bedNumber}`, {
            ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
            room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
            bed: { id: bed.id, bedNumber: bed.bedNumber, status: bed.status }
          });
        });
      });
    });

    // Enrich admissions with ward info and real billing calculations
    const enrichedAdmissions = activeAdmissions.map(admission => {
      const lookup = wardLookup.get(`${admission.roomNumber}-${admission.bedNumber}`) ||
        wardLookup.get(admission.roomNumber) || {};
      
      const wardInfo = lookup.ward || null;
      const dailyRate = wardInfo ? parseFloat(wardInfo.dailyRoomCharge?.toString() || '1000') : (admission.admissionType === 'ICU' ? 2500 : 1000);
      
      // Calculate stay duration
      const days = Math.max(1, Math.ceil((Date.now() - new Date(admission.admissionDate).getTime()) / (1000 * 60 * 60 * 24)));
      
      // Real advance paid from cashier
      const advancePaid = (admission.cashierRequests || []).reduce((sum: number, req: any) => sum + parseFloat(req.amount?.toString() || '0'), 0);
      
      // Real bill if exists
      const latestBill = admission.bills && admission.bills.length > 0 ? admission.bills[0] : null;
      
      const totalAmount = latestBill ? parseFloat(latestBill.totalAmount.toString()) : (days * dailyRate);
      const discountAmount = latestBill ? parseFloat(latestBill.discountAmount?.toString() || '0') : 0;
      const finalAdvance = latestBill ? parseFloat(latestBill.advancePaid?.toString() || advancePaid.toString()) : advancePaid;
      const amtPayable = latestBill ? parseFloat((latestBill.balanceAmount ?? (parseFloat(latestBill.netAmount?.toString() || '0') - finalAdvance)).toString()) : Math.max(0, totalAmount - finalAdvance);

      return {
        ...admission,
        ward: wardInfo ? {
          ...wardInfo,
          dailyCharge: dailyRate
        } : null,
        room: lookup.room || null,
        bed: lookup.bed || null,
        billingSummary: {
          dailyRate,
          days,
          totalAmount,
          discountAmount,
          advancePaid: finalAdvance,
          coPayment: 0,
          amtPayable
        }
      };
    });

    // Count ICU patients
    const icuPatients = enrichedAdmissions.filter(a => a.ward?.wardType === 'ICU').length;
    const dischargesDueToday = 0;

    // Get total beds and occupied beds
    const allBeds = wards.flatMap(ward =>
      ward.rooms.flatMap(room => room.beds)
    );
    const occupiedBeds = allBeds.filter(b => b.status === 'OCCUPIED').length;
    const availableBedsCount = allBeds.filter(b => b.status === 'AVAILABLE').length;
    const cleaningBedsCount = allBeds.filter(b => b.status === 'CLEANING').length;
    const totalBeds = allBeds.length;
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    // Ward statistics
    const wardStats = wards.map(ward => {
      const totalWardBeds = ward.rooms.reduce((sum, room) => sum + room.beds.length, 0);
      const occupiedWardBeds = ward.rooms.reduce(
        (sum, room) => sum + room.beds.filter(bed => bed.status === 'OCCUPIED').length,
        0
      );
      const availableBeds = ward.rooms.reduce(
        (sum, room) => sum + room.beds.filter(bed => bed.status === 'AVAILABLE').length,
        0
      );
      const cleaningBeds = ward.rooms.reduce(
        (sum, room) => sum + room.beds.filter(bed => bed.status === 'CLEANING').length,
        0
      );

      const wardRoomNumbers = ward.rooms.map(r => r.roomNumber);
      const wardAdmissions = enrichedAdmissions.filter(a => wardRoomNumbers.includes(a.roomNumber)).length;

      return {
        id: ward.id,
        name: ward.wardName,
        type: ward.wardType,
        dailyCharge: ward.dailyRoomCharge,
        totalBeds: totalWardBeds,
        occupiedBeds: occupiedWardBeds,
        availableBeds,
        cleaningBeds,
        admissions: wardAdmissions,
        occupancyRate: totalWardBeds > 0 ? Math.round((occupiedWardBeds / totalWardBeds) * 100) : 0
      };
    });

    let avgLengthOfStay = 0;
    if (dischargedPatients.length > 0) {
      const totalDays = dischargedPatients.reduce((sum, p) => {
        if (p.dischargeDate) {
          const days = Math.ceil(
            (p.dischargeDate.getTime() - p.admissionDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          return sum + days;
        }
        return sum;
      }, 0);
      avgLengthOfStay = Math.round(totalDays / dischargedPatients.length);
    }

    const responsePayload = {
      summary: {
        totalAdmitted: enrichedAdmissions.length,
        icuPatients,
        dischargesDueToday,
        totalBeds,
        occupiedBeds,
        availableBeds: availableBedsCount,
        cleaningBeds: cleaningBedsCount,
        occupancyRate,
        recentAdmissions: recentAdmissionsCount,
        dischargesThisWeek,
        avgLengthOfStay
      },
      wardStats,
      activeAdmissions: enrichedAdmissions
    };

    ipServerCache.setIpStats(responsePayload);

    return NextResponse.json(responsePayload);
  } catch (error: any) {
    console.error('Dashboard stats error:', error);
    return NextResponse.json({
      error: 'Failed to fetch dashboard statistics',
      details: error?.message || 'Unknown error'
    }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
