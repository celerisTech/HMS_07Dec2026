import { withAuth } from '@/lib/api-auth';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { ensureAppointmentsTable } from '@/lib/appointments-db';

async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureAppointmentsTable();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT a.*, DATE_FORMAT(a.appointmentDate, '%Y-%m-%d') AS appointmentDateStr,
              e.firstName AS doctorFirstName, e.lastName AS doctorLastName, e.specialization AS doctorSpecialization,
              p.patientId AS uhid, p.address AS patientAddress, p.city AS patientCity, p.dateOfBirth AS patientDob
       FROM hospital_appointments a
       LEFT JOIN employees e ON a.doctorId = e.id
       LEFT JOIN patients p ON a.patientId = p.id
       WHERE a.id = ? LIMIT 1`,
      params.id
    );
    if (!rows || rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Appointment not found' }, { status: 404 });
    }
    const r = rows[0];
    return NextResponse.json({
      success: true,
      data: {
        ...r,
        appointmentDate: r.appointmentDateStr || r.appointmentDate,
        doctorName: r.doctorFirstName ? `Dr. ${r.doctorFirstName} ${r.doctorLastName || ''}`.trim() : 'Doctor',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to fetch appointment' }, { status: 500 });
  }
}

async function _hms_PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureAppointmentsTable();
    const body = await request.json();
    const { action } = body;

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      'SELECT * FROM hospital_appointments WHERE id = ? LIMIT 1',
      params.id
    );
    if (!existingRows || existingRows.length === 0) {
      return NextResponse.json({ success: false, error: 'Appointment not found' }, { status: 404 });
    }

    if (action === 'cancel') {
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments SET status = 'cancelled', cancelReason = ?, updatedAt = NOW() WHERE id = ?`,
        body.cancelReason || null,
        params.id
      );
    } else if (action === 'no_show') {
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments SET status = 'no_show', updatedAt = NOW() WHERE id = ?`,
        params.id
      );
    } else if (action === 'edit_notes') {
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments SET notes = ?, updatedAt = NOW() WHERE id = ?`,
        body.notes ?? null,
        params.id
      );
    } else if (action === 'reschedule') {
      if (!body.appointmentDate || !body.appointmentTime) {
        return NextResponse.json({ success: false, error: 'New date and time are required' }, { status: 400 });
      }
      const targetDocId = body.doctorId || existingRows[0].doctorId;
      const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
      const dayOfWeek = dayNames[new Date(`${body.appointmentDate}T00:00:00`).getDay()] as any;
      const avail = await prisma.doctorAvailability.findUnique({
        where: { doctorId_dayOfWeek: { doctorId: targetDocId, dayOfWeek } },
      });
      if (avail && (!avail.isAvailable || body.appointmentTime < avail.startTime || body.appointmentTime >= avail.endTime)) {
        return NextResponse.json(
          {
            success: false,
            error: !avail.isAvailable
              ? `Doctor is not available on ${dayOfWeek}.`
              : `Time ${body.appointmentTime} is outside doctor's working hours (${avail.startTime} – ${avail.endTime}).`,
          },
          { status: 400 }
        );
      }
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments
         SET appointmentDate = ?, appointmentTime = ?, doctorId = COALESCE(?, doctorId), status = 'scheduled', updatedAt = NOW()
         WHERE id = ?`,
        body.appointmentDate,
        body.appointmentTime,
        body.doctorId || null,
        params.id
      );
    } else if (action === 'check_in') {
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments
         SET status = 'checked_in', opVisitId = ?, tokenNumber = ?, patientId = COALESCE(?, patientId), checkedInAt = NOW(), updatedAt = NOW()
         WHERE id = ?`,
        body.opVisitId || null,
        body.tokenNumber ?? null,
        body.patientId || null,
        params.id
      );
    } else {
      // Full edit
      await prisma.$executeRawUnsafe(
        `UPDATE hospital_appointments
         SET doctorId = COALESCE(?, doctorId),
             patientId = ?,
             appointmentDate = COALESCE(?, appointmentDate),
             appointmentTime = COALESCE(?, appointmentTime),
             title = ?,
             visitorName = COALESCE(?, visitorName),
             visitorMobile = COALESCE(?, visitorMobile),
             alternatePhone = ?,
             visitorEmail = ?,
             visitorAge = ?,
             visitorGender = COALESCE(?, visitorGender),
             bookingType = COALESCE(?, bookingType),
             purpose = COALESCE(?, purpose),
             source = ?,
             referenceDetails = ?,
             tag = ?,
             notes = ?,
             updatedAt = NOW()
         WHERE id = ?`,
        body.doctorId || null,
        body.patientId || null,
        body.appointmentDate || null,
        body.appointmentTime || null,
        body.title || null,
        body.visitorName || null,
        body.visitorMobile || null,
        body.alternatePhone || null,
        body.visitorEmail || null,
        body.visitorAge || null,
        body.visitorGender || null,
        body.bookingType || null,
        body.purpose || null,
        body.source || null,
        body.referenceDetails || null,
        body.tag || null,
        body.notes ?? null,
        params.id
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating appointment:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update appointment' }, { status: 500 });
  }
}

async function _hms_DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureAppointmentsTable();
    await prisma.$executeRawUnsafe('DELETE FROM hospital_appointments WHERE id = ?', params.id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete appointment' }, { status: 500 });
  }
}

export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'RECEPTIONIST', 'FRONT_DESK', 'DOCTOR', 'NURSE']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'RECEPTIONIST', 'FRONT_DESK']);
