import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import { serverCache } from '@/lib/services/server-cache.service';

async function fetchDischargedAdmissionsData() {
    const [admissionRows, roomWardRows] = await Promise.all([
        prisma.$queryRawUnsafe<any[]>(
            `SELECT
              a.id, a.admissionDate, a.expectedDischargeDate, a.dischargeDate, a.roomNumber, a.bedNumber,
              a.status, a.diagnosis, a.chiefComplaint, a.admissionType, a.patientId, a.doctorId,
              p.id AS p_id, p.patientId AS p_patientId, p.firstName AS p_firstName, p.lastName AS p_lastName,
              p.gender AS p_gender, p.age AS p_age, p.phone AS p_phone, p.bloodGroup AS p_bloodGroup,
              d.id AS d_id, d.employeeCode AS d_employeeCode, d.firstName AS d_firstName, d.lastName AS d_lastName,
              d.specialization AS d_specialization
             FROM admissions a
             INNER JOIN patients p ON a.patientId = p.id
             LEFT JOIN employees d ON a.doctorId = d.id
             WHERE a.status = 'discharged'
             ORDER BY a.dischargeDate DESC
             LIMIT 100`
        ),
        ipServerCache.getRoomWardLookup()
            ? Promise.resolve(null)
            : prisma.$queryRawUnsafe<any[]>(
                `SELECT r.roomNumber, w.id AS wardId, w.wardName, w.wardType
                 FROM rooms r
                 INNER JOIN wards w ON r.wardId = w.id`
            )
    ]);

    let roomWardLookup = ipServerCache.getRoomWardLookup();
    if (!roomWardLookup && Array.isArray(roomWardRows)) {
        roomWardLookup = new Map();
        for (const row of roomWardRows) {
            roomWardLookup.set(row.roomNumber, {
                id: row.wardId,
                wardName: row.wardName,
                wardType: row.wardType
            });
        }
        ipServerCache.setRoomWardLookup(roomWardLookup);
    }

    const enrichedAdmissions = admissionRows.map(row => ({
        id: row.id,
        admissionDate: row.admissionDate,
        expectedDischargeDate: row.expectedDischargeDate,
        dischargeDate: row.dischargeDate,
        roomNumber: row.roomNumber,
        bedNumber: row.bedNumber,
        status: row.status,
        diagnosis: row.diagnosis,
        chiefComplaint: row.chiefComplaint,
        admissionType: row.admissionType,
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
        ward: roomWardLookup?.get(row.roomNumber) || null
    }));

    ipServerCache.setDischargedAdmissions(enrichedAdmissions);
    return enrichedAdmissions;
}

async function _hms_GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getDischargedAdmissions();
            if (cached) return NextResponse.json(cached);
        }

        const enrichedAdmissions = await serverCache.getOrSet(
            'ip:discharged-admissions',
            fetchDischargedAdmissionsData,
            { freshTtlMs: 30_000, staleTtlMs: 300_000, forceFresh }
        );

        return NextResponse.json(enrichedAdmissions);
    } catch (error) {
        console.error('Error fetching discharged admissions:', error);
        return NextResponse.json({ error: 'Failed to fetch discharged admissions' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
