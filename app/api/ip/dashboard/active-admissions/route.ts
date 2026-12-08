import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import { serverCache } from '@/lib/services/server-cache.service';

async function fetchActiveAdmissionsData() {
    const [admissionRows, wardBedRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
            `SELECT
              a.id, a.admissionDate, a.expectedDischargeDate, a.roomNumber, a.bedNumber,
              a.status, a.diagnosis, a.chiefComplaint, a.admissionType, a.dischargeDate,
              a.patientId, a.doctorId,
              p.id AS p_id, p.patientId AS p_patientId, p.firstName AS p_firstName, p.lastName AS p_lastName,
              p.gender AS p_gender, p.age AS p_age, p.phone AS p_phone, p.bloodGroup AS p_bloodGroup,
              d.id AS d_id, d.employeeCode AS d_employeeCode, d.firstName AS d_firstName, d.lastName AS d_lastName,
              d.specialization AS d_specialization
             FROM admissions a
             INNER JOIN patients p ON a.patientId = p.id
             LEFT JOIN employees d ON a.doctorId = d.id
             WHERE a.status = 'admitted'
             ORDER BY a.admissionDate DESC
             LIMIT 200`
        ),
        ipServerCache.getWardLookup()
            ? Promise.resolve(null)
            : prisma.$queryRawUnsafe<any[]>(
                `SELECT
                  w.id AS wardId, w.wardName, w.wardType, w.dailyRoomCharge,
                  r.id AS roomId, r.roomNumber, r.roomType,
                  b.id AS bedId, b.bedNumber, b.status AS bedStatus
                 FROM wards w
                 LEFT JOIN rooms r ON r.wardId = w.id
                 LEFT JOIN beds b ON b.roomId = r.id`
            )
    ]);

    let wardLookup = ipServerCache.getWardLookup();
    if (!wardLookup && Array.isArray(wardBedRows)) {
        wardLookup = new Map();
        for (const row of wardBedRows) {
            if (row.roomNumber && row.bedNumber) {
                wardLookup.set(`${row.roomNumber}-${row.bedNumber}`, {
                    ward: { id: row.wardId, wardName: row.wardName, wardType: row.wardType, dailyRoomCharge: row.dailyRoomCharge },
                    room: { id: row.roomId, roomNumber: row.roomNumber, roomType: row.roomType },
                    bed: { id: row.bedId, bedNumber: row.bedNumber, status: row.bedStatus }
                });
            }
        }
        ipServerCache.setWardLookup(wardLookup);
    }

    const enrichedAdmissions = admissionRows.map(row => {
        const lookup = wardLookup?.get(`${row.roomNumber}-${row.bedNumber}`) || {};
        return {
            id: row.id,
            admissionDate: row.admissionDate,
            expectedDischargeDate: row.expectedDischargeDate,
            roomNumber: row.roomNumber,
            bedNumber: row.bedNumber,
            status: row.status,
            diagnosis: row.diagnosis,
            chiefComplaint: row.chiefComplaint,
            admissionType: row.admissionType,
            dischargeDate: row.dischargeDate,
            patientId: row.patientId,
            doctorId: row.doctorId,
            patient: {
                id: row.p_id,
                patientId: row.p_patientId,
                firstName: row.p_firstName,
                lastName: row.p_lastName,
                gender: row.p_gender,
                age: row.p_age,
                phone: row.p_phone,
                bloodGroup: row.p_bloodGroup,
            },
            doctor: row.d_id ? {
                id: row.d_id,
                employeeCode: row.d_employeeCode,
                firstName: row.d_firstName,
                lastName: row.d_lastName,
                specialization: row.d_specialization,
            } : null,
            ward: lookup.ward || null,
            room: lookup.room || null,
            bed: lookup.bed || null,
        };
    });

    ipServerCache.setActiveAdmissions(enrichedAdmissions);
    return enrichedAdmissions;
}

async function _hms_GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getActiveAdmissions();
            if (cached) return NextResponse.json(cached);
        }

        const enrichedAdmissions = await serverCache.getOrSet(
            'ip:active-admissions',
            fetchActiveAdmissionsData,
            { freshTtlMs: 30_000, staleTtlMs: 300_000, forceFresh }
        );

        return NextResponse.json(enrichedAdmissions);
    } catch (error) {
        console.error('Error fetching active admissions:', error);
        return NextResponse.json({ error: 'Failed to fetch active admissions' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
