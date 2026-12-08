import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import { serverCache } from '@/lib/services/server-cache.service';

async function computeIpDashboardStats() {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  // Run 5 flat single-round-trip SQL queries in parallel (replaces 11+ sequential Prisma include queries)
  const [
    admissionRows,
    billRows,
    advanceRows,
    wardBedRows,
    summaryRows,
  ] = await Promise.all([
    prisma.$queryRawUnsafe<any[]>(
      `SELECT
        a.id, a.patientId, a.doctorId, a.admissionDate, a.dischargeDate, a.expectedDischargeDate,
        a.roomNumber, a.bedNumber, a.status, a.admissionType, a.diagnosis, a.chiefComplaint, a.notes,
        a.surgeryPackageId, a.surgeryPackageName, a.surgeryPackagePrice, a.createdAt, a.updatedAt,
        p.id AS p_id, p.patientId AS p_patientId, p.firstName AS p_firstName, p.lastName AS p_lastName,
        p.phone AS p_phone, p.gender AS p_gender, p.age AS p_age, p.bloodGroup AS p_bloodGroup,
        d.id AS d_id, d.employeeCode AS d_employeeCode, d.firstName AS d_firstName, d.lastName AS d_lastName,
        d.specialization AS d_specialization
       FROM admissions a
       INNER JOIN patients p ON a.patientId = p.id
       LEFT JOIN employees d ON a.doctorId = d.id
       WHERE a.status = 'admitted'
       ORDER BY a.admissionDate DESC`
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT b.id, b.admissionId, b.totalAmount, b.discountAmount, b.advancePaid, b.balanceAmount, b.netAmount, b.paymentStatus
       FROM bills b
       INNER JOIN admissions a ON b.admissionId = a.id
       WHERE a.status = 'admitted'`
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT c.admissionId, COALESCE(SUM(c.amount), 0) AS totalAdvance
       FROM cashier_payment_requests c
       INNER JOIN admissions a ON c.admissionId = a.id
       WHERE a.status = 'admitted' AND c.requestType = 'ADMISSION_ADVANCE' AND c.status = 'PAID'
       GROUP BY c.admissionId`
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT
        w.id AS wardId, w.wardName, w.wardType, w.dailyRoomCharge,
        r.id AS roomId, r.roomNumber, r.roomType,
        b.id AS bedId, b.bedNumber, b.status AS bedStatus
       FROM wards w
       LEFT JOIN rooms r ON r.wardId = w.id
       LEFT JOIN beds b ON b.roomId = r.id`
    ),
    prisma.$queryRawUnsafe<any[]>(
      `SELECT
        (SELECT COUNT(*) FROM admissions WHERE admissionDate >= ?) AS recentAdmissionsCount,
        (SELECT COUNT(*) FROM admissions WHERE status = 'discharged' AND dischargeDate >= ?) AS dischargesThisWeek,
        (SELECT COALESCE(ROUND(AVG(GREATEST(1, CEIL(TIMESTAMPDIFF(SECOND, admissionDate, dischargeDate) / 86400)))), 0)
         FROM (SELECT admissionDate, dischargeDate FROM admissions WHERE status = 'discharged' AND dischargeDate IS NOT NULL ORDER BY dischargeDate DESC LIMIT 50) t
        ) AS avgLengthOfStay`,
      weekAgo,
      weekAgo
    ),
  ]);

  // Group bills and advances by admissionId
  const billsByAdmission = new Map<string, any[]>();
  for (const b of billRows) {
    if (!b.admissionId) continue;
    const arr = billsByAdmission.get(b.admissionId) || [];
    arr.push({
      id: b.id,
      totalAmount: b.totalAmount,
      discountAmount: b.discountAmount,
      advancePaid: b.advancePaid,
      balanceAmount: b.balanceAmount,
      netAmount: b.netAmount,
      paymentStatus: b.paymentStatus,
    });
    billsByAdmission.set(b.admissionId, arr);
  }

  const advanceByAdmission = new Map<string, number>();
  for (const adv of advanceRows) {
    if (adv.admissionId) {
      advanceByAdmission.set(adv.admissionId, Number(adv.totalAdvance || 0));
    }
  }

  // Reconstruct ward structure and lookup map
  const wardsMap = new Map<string, { id: string; wardName: string; wardType: string; dailyRoomCharge: any; rooms: Map<string, { id: string; roomNumber: string; roomType: string; beds: any[] }> }>();
  const wardLookup = new Map<string, any>();

  for (const row of wardBedRows) {
    let ward = wardsMap.get(row.wardId);
    if (!ward) {
      ward = {
        id: row.wardId,
        wardName: row.wardName,
        wardType: row.wardType,
        dailyRoomCharge: row.dailyRoomCharge,
        rooms: new Map(),
      };
      wardsMap.set(row.wardId, ward);
    }

    if (row.roomId) {
      let room = ward.rooms.get(row.roomId);
      if (!room) {
        room = {
          id: row.roomId,
          roomNumber: row.roomNumber,
          roomType: row.roomType,
          beds: [],
        };
        ward.rooms.set(row.roomId, room);
        wardLookup.set(row.roomNumber, {
          ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
          room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
        });
      }

      if (row.bedId) {
        const bed = { id: row.bedId, bedNumber: row.bedNumber, status: row.bedStatus };
        room.beds.push(bed);
        wardLookup.set(`${row.roomNumber}-${row.bedNumber}`, {
          ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
          room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
          bed,
        });
      }
    }
  }

  // Enrich admissions with ward info and billing calculations
  const nowMs = Date.now();
  const enrichedAdmissions = admissionRows.map((row) => {
    const lookup = wardLookup.get(`${row.roomNumber}-${row.bedNumber}`) ||
      wardLookup.get(row.roomNumber) || {};

    const wardInfo = lookup.ward || null;
    const dailyRate = wardInfo
      ? parseFloat(wardInfo.dailyRoomCharge?.toString() || '1000')
      : (row.admissionType === 'ICU' ? 2500 : 1000);

    const days = Math.max(1, Math.ceil((nowMs - new Date(row.admissionDate).getTime()) / (1000 * 60 * 60 * 24)));
    const advancePaid = advanceByAdmission.get(row.id) || 0;
    const admBills = billsByAdmission.get(row.id) || [];
    const latestBill = admBills.length > 0 ? admBills[0] : null;

    const totalAmount = latestBill ? parseFloat(latestBill.totalAmount.toString()) : (days * dailyRate);
    const discountAmount = latestBill ? parseFloat(latestBill.discountAmount?.toString() || '0') : 0;
    const finalAdvance = latestBill ? parseFloat(latestBill.advancePaid?.toString() || advancePaid.toString()) : advancePaid;
    const amtPayable = latestBill
      ? parseFloat((latestBill.balanceAmount ?? (parseFloat(latestBill.netAmount?.toString() || '0') - finalAdvance)).toString())
      : Math.max(0, totalAmount - finalAdvance);

    return {
      id: row.id,
      patientId: row.patientId,
      doctorId: row.doctorId,
      admissionDate: row.admissionDate,
      dischargeDate: row.dischargeDate,
      expectedDischargeDate: row.expectedDischargeDate,
      roomNumber: row.roomNumber,
      bedNumber: row.bedNumber,
      status: row.status,
      admissionType: row.admissionType,
      diagnosis: row.diagnosis,
      chiefComplaint: row.chiefComplaint,
      notes: row.notes,
      surgeryPackageId: row.surgeryPackageId,
      surgeryPackageName: row.surgeryPackageName,
      surgeryPackagePrice: row.surgeryPackagePrice,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      patient: {
        id: row.p_id,
        patientId: row.p_patientId,
        firstName: row.p_firstName,
        lastName: row.p_lastName,
        phone: row.p_phone,
        gender: row.p_gender,
        age: row.p_age,
        bloodGroup: row.p_bloodGroup,
      },
      doctor: row.d_id ? {
        id: row.d_id,
        employeeCode: row.d_employeeCode,
        firstName: row.d_firstName,
        lastName: row.d_lastName,
        specialization: row.d_specialization,
      } : null,
      bills: admBills,
      ward: wardInfo ? { ...wardInfo, dailyCharge: dailyRate } : null,
      room: lookup.room || null,
      bed: lookup.bed || null,
      billingSummary: {
        dailyRate,
        days,
        totalAmount,
        discountAmount,
        advancePaid: finalAdvance,
        coPayment: 0,
        amtPayable,
      },
    };
  });

  const icuPatients = enrichedAdmissions.filter(a => a.ward?.wardType === 'ICU').length;
  const dischargesDueToday = 0;

  const wardsArr = Array.from(wardsMap.values()).map(w => ({
    ...w,
    rooms: Array.from(w.rooms.values()),
  }));

  const allBeds = wardsArr.flatMap(w => w.rooms.flatMap(r => r.beds));
  const occupiedBeds = allBeds.filter(b => b.bedStatus === 'OCCUPIED' || b.status === 'OCCUPIED').length;
  const availableBedsCount = allBeds.filter(b => b.bedStatus === 'AVAILABLE' || b.status === 'AVAILABLE').length;
  const cleaningBedsCount = allBeds.filter(b => b.bedStatus === 'CLEANING' || b.status === 'CLEANING').length;
  const totalBeds = allBeds.length;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const wardStats = wardsArr.map(ward => {
    const totalWardBeds = ward.rooms.reduce((sum, room) => sum + room.beds.length, 0);
    const occupiedWardBeds = ward.rooms.reduce((sum, room) => sum + room.beds.filter(bed => bed.status === 'OCCUPIED').length, 0);
    const availableBeds = ward.rooms.reduce((sum, room) => sum + room.beds.filter(bed => bed.status === 'AVAILABLE').length, 0);
    const cleaningBeds = ward.rooms.reduce((sum, room) => sum + room.beds.filter(bed => bed.status === 'CLEANING').length, 0);
    const wardRoomSet = new Set(ward.rooms.map(r => r.roomNumber));
    const wardAdmissions = enrichedAdmissions.filter(a => wardRoomSet.has(a.roomNumber)).length;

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
      occupancyRate: totalWardBeds > 0 ? Math.round((occupiedWardBeds / totalWardBeds) * 100) : 0,
    };
  });

  const summaryRow = summaryRows?.[0] || {};
  const recentAdmissionsCount = Number(summaryRow.recentAdmissionsCount || 0);
  const dischargesThisWeek = Number(summaryRow.dischargesThisWeek || 0);
  const avgLengthOfStay = Number(summaryRow.avgLengthOfStay || 0);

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
      avgLengthOfStay,
    },
    wardStats,
    activeAdmissions: enrichedAdmissions,
  };

  ipServerCache.setIpStats(responsePayload);
  ipServerCache.setWardLookup(wardLookup);

  return responsePayload;
}

async function _hms_GET(request: Request) {
  try {
    if (!prisma) {
      throw new Error('Prisma client not initialized');
    }

    const { searchParams } = new URL(request.url);
    const forceFresh = searchParams.get('fresh') === 'true';

    if (!forceFresh) {
      const legacyCached = ipServerCache.getIpStats();
      if (legacyCached) return NextResponse.json(legacyCached);
    }

    const responsePayload = await serverCache.getOrSet(
      'ip:dashboard:stats',
      computeIpDashboardStats,
      { freshTtlMs: 30_000, staleTtlMs: 300_000, forceFresh }
    );

    return NextResponse.json(responsePayload);
  } catch (error: any) {
    console.error('Dashboard stats error:', error);
    return NextResponse.json({
      error: 'Failed to fetch dashboard statistics',
      details: error?.message || 'Unknown error',
    }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
