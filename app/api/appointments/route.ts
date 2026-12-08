import { withAuth } from '@/lib/api-auth';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { ensureAppointmentsTable } from '@/lib/appointments-db';
import crypto from 'crypto';

async function _hms_GET(request: NextRequest) {
  try {
    await ensureAppointmentsTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const date = searchParams.get('date');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const doctorId = searchParams.get('doctorId');
    const status = searchParams.get('status');
    const search = searchParams.get('search')?.trim();

    if (id) {
      const rows: any[] = await prisma.$queryRawUnsafe(
        `SELECT a.*, DATE_FORMAT(a.appointmentDate, '%Y-%m-%d') AS appointmentDateStr,
                e.firstName AS doctorFirstName, e.lastName AS doctorLastName, e.specialization AS doctorSpecialization,
                p.patientId AS uhid, p.address AS patientAddress, p.city AS patientCity, p.dateOfBirth AS patientDob
         FROM hospital_appointments a
         LEFT JOIN employees e ON a.doctorId = e.id
         LEFT JOIN patients p ON a.patientId = p.id
         WHERE a.id = ? LIMIT 1`,
        id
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
    }

    const conditions: string[] = [];
    const params: any[] = [];

    if (startDate && endDate) {
      conditions.push('a.appointmentDate >= DATE(?) AND a.appointmentDate < DATE_ADD(DATE(?), INTERVAL 1 DAY)');
      params.push(startDate, endDate);
    } else if (date) {
      conditions.push('a.appointmentDate >= DATE(?) AND a.appointmentDate < DATE_ADD(DATE(?), INTERVAL 1 DAY)');
      params.push(date, date);
    }

    if (doctorId && doctorId !== 'ALL') {
      conditions.push('a.doctorId = ?');
      params.push(doctorId);
    }

    if (status && status !== 'ALL') {
      conditions.push('a.status = ?');
      params.push(status);
    }

    if (search) {
      conditions.push('(a.visitorName LIKE ? OR a.visitorMobile LIKE ? OR p.patientId LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [appointments, doctors] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT a.*, DATE_FORMAT(a.appointmentDate, '%Y-%m-%d') AS appointmentDateStr,
                e.firstName AS doctorFirstName, e.lastName AS doctorLastName, e.specialization AS doctorSpecialization,
                p.patientId AS uhid, p.address AS patientAddress, p.city AS patientCity
         FROM hospital_appointments a
         LEFT JOIN employees e ON a.doctorId = e.id
         LEFT JOIN patients p ON a.patientId = p.id
         ${whereClause}
         ORDER BY a.appointmentDate ASC, a.appointmentTime ASC, a.createdAt ASC`,
        ...params
      ) as Promise<any[]>,
      prisma.employee.findMany({
        where: { employeeType: 'DOCTOR' },
        include: { availability: true },
        orderBy: { firstName: 'asc' },
      }),
    ]);

    const normalized = (appointments || []).map((r: any) => ({
      ...r,
      appointmentDate: r.appointmentDateStr || r.appointmentDate,
      isRecurring: Boolean(r.isRecurring),
      anySlot: Boolean(r.anySlot),
      doctorName: r.doctorFirstName ? `Dr. ${r.doctorFirstName} ${r.doctorLastName || ''}`.trim() : 'Doctor',
    }));

    const counts = {
      waiting: normalized.filter((a) => a.status === 'scheduled').length,
      checked: normalized.filter((a) => a.status === 'checked_in').length,
      noshow: normalized.filter((a) => a.status === 'no_show').length,
      cancelled: normalized.filter((a) => a.status === 'cancelled').length,
    };

    return NextResponse.json({
      success: true,
      data: normalized,
      doctors: doctors.map((d) => ({
        id: d.id,
        name: `Dr. ${d.firstName} ${d.lastName || ''}`.trim(),
        specialization: d.specialization || 'General',
        consultationFee: Number(d.consultationFee || 0),
        availability: d.availability || [],
      })),
      counts,
    });
  } catch (error: any) {
    console.error('Error fetching appointments:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch appointments' },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    await ensureAppointmentsTable();
    const session = await getSession();
    const body = await request.json();

    const {
      patientId,
      doctorId,
      appointmentDate,
      appointmentTime,
      durationMinutes = 30,
      title,
      visitorName,
      visitorMobile,
      alternatePhone,
      visitorEmail,
      visitorAge,
      visitorGender = 'Male',
      bookingType = 'Call',
      purpose = 'Consultation',
      source,
      referenceDetails,
      tag,
      notes,
      isRecurring = false,
      recurringWeeks = 1,
      anySlot = false,
    } = body;

    if (!doctorId || !appointmentDate || !appointmentTime || !visitorName || !visitorMobile) {
      return NextResponse.json(
        { success: false, error: 'Doctor, Date, Time, Visitor Name, and Mobile are required' },
        { status: 400 }
      );
    }

    // Enforce doctor's weekly availability schedule (unless Any Slot Booking is enabled)
    const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const reqDateObj = new Date(`${appointmentDate}T00:00:00`);
    const dayOfWeek = dayNames[reqDateObj.getDay()] as any;
    const avail = await prisma.doctorAvailability.findUnique({
      where: { doctorId_dayOfWeek: { doctorId, dayOfWeek } },
    });

    if (avail) {
      if (!avail.isAvailable && !anySlot) {
        return NextResponse.json(
          { success: false, error: `Doctor is not available on ${dayOfWeek}.` },
          { status: 400 }
        );
      }
      if (!anySlot && (appointmentTime < avail.startTime || appointmentTime >= avail.endTime)) {
        return NextResponse.json(
          {
            success: false,
            error: `Time ${appointmentTime} is outside doctor's working hours (${avail.startTime} – ${avail.endTime}).`,
          },
          { status: 400 }
        );
      }
    }

    // Check slot conflict unless anySlot is enabled
    if (!anySlot) {
      const conflicts: any[] = await prisma.$queryRawUnsafe(
        `SELECT id, visitorName FROM hospital_appointments
         WHERE doctorId = ? AND appointmentDate >= DATE(?) AND appointmentDate < DATE_ADD(DATE(?), INTERVAL 1 DAY) AND appointmentTime = ? AND status = 'scheduled'
         LIMIT 1`,
        doctorId,
        appointmentDate,
        appointmentDate,
        appointmentTime
      );
      if (conflicts && conflicts.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Slot ${appointmentTime} is already booked for ${conflicts[0].visitorName}. Enable "Any Slot Booking" or choose another time.`,
          },
          { status: 409 }
        );
      }
    }

    const repeatCount = isRecurring ? Math.min(Math.max(Number(recurringWeeks) || 1, 1), 12) : 1;
    const createdIds: string[] = [];

    for (let i = 0; i < repeatCount; i++) {
      const baseDt = new Date(`${appointmentDate}T00:00:00`);
      baseDt.setDate(baseDt.getDate() + i * 7);
      const y = baseDt.getFullYear();
      const m = String(baseDt.getMonth() + 1).padStart(2, '0');
      const d = String(baseDt.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;
      const id = crypto.randomUUID();

      await prisma.$executeRawUnsafe(
        `INSERT INTO hospital_appointments (
          id, patientId, doctorId, appointmentDate, appointmentTime, durationMinutes,
          title, visitorName, visitorMobile, alternatePhone, visitorEmail, visitorAge, visitorGender,
          bookingType, purpose, source, referenceDetails, tag, notes, isRecurring, anySlot,
          status, createdBy, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, NOW(), NOW())`,
        id,
        patientId || null,
        doctorId,
        dateStr,
        appointmentTime,
        Number(durationMinutes) || 30,
        title || null,
        String(visitorName).trim(),
        String(visitorMobile).trim(),
        alternatePhone || null,
        visitorEmail || null,
        visitorAge || null,
        visitorGender || 'Male',
        bookingType || 'Call',
        purpose || 'Consultation',
        source || null,
        referenceDetails || null,
        tag || null,
        notes || null,
        isRecurring ? 1 : 0,
        anySlot ? 1 : 0,
        session?.username || 'staff'
      );
      createdIds.push(id);
    }

    return NextResponse.json({
      success: true,
      data: { id: createdIds[0], createdIds, count: createdIds.length },
    });
  } catch (error: any) {
    console.error('Error creating appointment:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to book appointment' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'RECEPTIONIST', 'FRONT_DESK', 'DOCTOR', 'NURSE']);
