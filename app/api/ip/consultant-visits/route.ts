import { withAuth } from '@/lib/api-auth';
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalTodayYMD } from '@/lib/utils/time';

let tableInitialized = false;

async function ensureTable() {
  if (tableInitialized) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS consultant_visits (
        id VARCHAR(36) PRIMARY KEY,
        admissionId VARCHAR(36) NOT NULL,
        patientId VARCHAR(36) NOT NULL,
        dayNumber INT NOT NULL DEFAULT 1,
        visitDate DATE NOT NULL,
        visitTime VARCHAR(20) NOT NULL,
        doctorId VARCHAR(36) NULL,
        doctorName VARCHAR(255) NOT NULL,
        specialization VARCHAR(255) NULL,
        nurseStaffName VARCHAR(255) NULL,
        signature VARCHAR(255) NULL,
        visitType VARCHAR(50) NOT NULL DEFAULT 'ROUTINE',
        remarks TEXT NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admission (admissionId),
        INDEX idx_patient (patientId),
        INDEX idx_visitDate (visitDate)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    tableInitialized = true;
  } catch (err) {
    console.warn('ensureTable warning (table may already exist):', err);
  }
}

async function _hms_GET(request: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const admissionId = searchParams.get('admissionId');
    const patientId = searchParams.get('patientId');
    const dateParam = searchParams.get('date');
    const isToday = searchParams.get('today') === 'true';
    const activeInpatientsOnly = searchParams.get('activeInpatients') === 'true';

    // 1. Dashboard summary: Today's visits across all inpatients
    if (isToday || dateParam) {
      const hospitalTz = await getServerHospitalTimezone();
      const targetDate = dateParam || getHospitalTodayYMD(hospitalTz);
      const visits: any[] = await prisma.$queryRawUnsafe(`
        SELECT 
          cv.id,
          cv.admissionId,
          cv.patientId,
          cv.dayNumber,
          DATE_FORMAT(cv.visitDate, '%Y-%m-%d') AS visitDate,
          cv.visitTime,
          cv.doctorId,
          cv.doctorName,
          cv.specialization,
          cv.nurseStaffName,
          cv.signature,
          cv.visitType,
          cv.remarks,
          cv.createdAt,
          cv.updatedAt,
          p.firstName AS patientFirstName,
          p.lastName AS patientLastName,
          p.patientId AS uhid,
          p.phone AS patientPhone,
          p.gender AS patientGender,
          p.age AS patientAge,
          CONCAT('IP-', UPPER(SUBSTRING(a.id, 1, 8))) AS admissionNumber,
          a.roomNumber,
          a.bedNumber,
          a.status AS admissionStatus
        FROM consultant_visits cv
        JOIN patients p ON cv.patientId = p.id
        LEFT JOIN admissions a ON cv.admissionId = a.id
        WHERE DATE(cv.visitDate) = DATE(?)
        ORDER BY cv.createdAt DESC, cv.visitTime DESC
      `, targetDate);

      return NextResponse.json({
        success: true,
        date: targetDate,
        totalVisits: visits.length,
        data: visits,
      });
    }

    // 2. Inpatients List with Today's Visits overview for Dashboard Card
    if (activeInpatientsOnly) {
      const hospitalTz = await getServerHospitalTimezone();
      const todayStr = getHospitalTodayYMD(hospitalTz);
      const inpatients: any[] = await prisma.$queryRawUnsafe(`
        SELECT 
          a.id AS admissionId,
          CONCAT('IP-', UPPER(SUBSTRING(a.id, 1, 8))) AS admissionNumber,
          a.admissionDate,
          a.roomNumber,
          a.bedNumber,
          a.diagnosis,
          p.id AS patientId,
          p.patientId AS uhid,
          p.firstName,
          p.lastName,
          p.age,
          p.gender,
          p.phone,
          (SELECT COUNT(*) FROM consultant_visits cv WHERE cv.admissionId = a.id) AS totalVisits,
          (SELECT COUNT(*) FROM consultant_visits cv WHERE cv.admissionId = a.id AND DATE(cv.visitDate) = DATE(?)) AS todayVisits
        FROM admissions a
        JOIN patients p ON a.patientId = p.id
        WHERE LOWER(a.status) = 'admitted' OR a.status = 'ADMITTED' OR a.dischargeDate IS NULL
        ORDER BY a.roomNumber ASC, a.bedNumber ASC, a.admissionDate DESC
      `, todayStr);

      return NextResponse.json({
        success: true,
        data: inpatients,
      });
    }

    // 3. Admission Specific Visits (Grouped Day-wise for the Consultant Visiting Card)
    if (admissionId) {
      const admission: any = await prisma.admission.findUnique({
        where: { id: admissionId },
        include: {
          patient: true,
          doctor: true,
        },
      });

      if (!admission) {
        return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
      }

      const visits: any[] = await prisma.$queryRawUnsafe(`
        SELECT 
          cv.id,
          cv.admissionId,
          cv.patientId,
          cv.dayNumber,
          DATE_FORMAT(cv.visitDate, '%Y-%m-%d') AS visitDate,
          cv.visitTime,
          cv.doctorId,
          cv.doctorName,
          cv.specialization,
          cv.nurseStaffName,
          cv.signature,
          cv.visitType,
          cv.remarks,
          cv.createdAt,
          cv.updatedAt
        FROM consultant_visits cv 
        WHERE cv.admissionId = ? 
        ORDER BY cv.visitDate ASC, cv.visitTime ASC, cv.createdAt ASC
      `, admissionId);

      // Group visits Day-wise
      const dayMap: { [day: number]: { dayNumber: number; date: string; visits: any[] } } = {};

      visits.forEach((v) => {
        const dNum = v.dayNumber || 1;
        const dStr = v.visitDate ? new Date(v.visitDate).toISOString().split('T')[0] : '';
        if (!dayMap[dNum]) {
          dayMap[dNum] = {
            dayNumber: dNum,
            date: dStr,
            visits: [],
          };
        }
        dayMap[dNum].visits.push(v);
      });

      const dayWiseList = Object.values(dayMap).sort((a, b) => a.dayNumber - b.dayNumber);

      return NextResponse.json({
        success: true,
        admission: {
          id: admission.id,
          admissionNumber: (admission as any).admissionNumber || `IP-${admission.id.slice(0, 8).toUpperCase()}`,
          admissionDate: admission.admissionDate,
          roomNumber: admission.roomNumber,
          bedNumber: admission.bedNumber,
          diagnosis: admission.diagnosis,
          patient: admission.patient,
          attendingDoctor: admission.doctor,
        },
        totalVisits: visits.length,
        dayWiseList,
        rawVisits: visits,
      });
    }

    // 4. Patient Specific Visits across admissions
    if (patientId) {
      const visits: any[] = await prisma.$queryRawUnsafe(`
        SELECT cv.*, CONCAT('IP-', UPPER(SUBSTRING(a.id, 1, 8))) AS admissionNumber, a.admissionDate, a.roomNumber, a.bedNumber
        FROM consultant_visits cv
        LEFT JOIN admissions a ON cv.admissionId = a.id
        WHERE cv.patientId = ?
        ORDER BY cv.visitDate DESC, cv.visitTime DESC
      `, patientId);

      return NextResponse.json({
        success: true,
        data: visits,
      });
    }

    // Default: recent visits (across all patients for master entry register)
    const recent: any[] = await prisma.$queryRawUnsafe(`
      SELECT 
        cv.id,
        cv.admissionId,
        cv.patientId,
        cv.dayNumber,
        DATE_FORMAT(cv.visitDate, '%Y-%m-%d') AS visitDate,
        cv.visitTime,
        cv.doctorId,
        cv.doctorName,
        cv.specialization,
        cv.nurseStaffName,
        cv.signature,
        cv.visitType,
        cv.remarks,
        cv.createdAt,
        cv.updatedAt, 
        p.firstName AS patientFirstName, 
        p.lastName AS patientLastName, 
        p.patientId AS uhid, 
        p.gender AS patientGender, 
        p.age AS patientAge, 
        p.phone AS patientPhone, 
        a.roomNumber, 
        a.bedNumber, 
        CONCAT('IP-', UPPER(SUBSTRING(a.id, 1, 8))) AS admissionNumber,
        a.admissionDate
      FROM consultant_visits cv
      JOIN patients p ON cv.patientId = p.id
      LEFT JOIN admissions a ON cv.admissionId = a.id
      ORDER BY cv.visitDate DESC, cv.createdAt DESC
      LIMIT 250
    `);

    return NextResponse.json({
      success: true,
      data: recent,
    });
  } catch (error: any) {
    console.error('Error in consultant-visits GET:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to fetch visits' }, { status: 500 });
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    await ensureTable();
    const body = await request.json();
    const {
      admissionId,
      patientId: inputPatientId,
      visitDate,
      visitTime,
      doctorId,
      doctorName,
      specialization,
      nurseStaffName,
      signature,
      visitType = 'ROUTINE',
      remarks,
      upsertByDate,
    } = body;

    if (!admissionId) {
      return NextResponse.json({ success: false, error: 'Admission ID is required' }, { status: 400 });
    }

    if (!doctorName || !doctorName.trim()) {
      return NextResponse.json({ success: false, error: 'Doctor name is required' }, { status: 400 });
    }

    if (!visitDate) {
      return NextResponse.json({ success: false, error: 'Visit date is required' }, { status: 400 });
    }

    // Fetch admission to get patientId and admissionDate
    const admission = await prisma.admission.findUnique({
      where: { id: admissionId },
      select: {
        id: true,
        patientId: true,
        admissionDate: true,
      },
    });

    if (!admission) {
      return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
    }

    const patientId = inputPatientId || admission.patientId;

    // Use visitDate directly as YYYY-MM-DD string without any timezone shift!
    const cleanDateStr = typeof visitDate === 'string' && visitDate.includes('T')
      ? visitDate.split('T')[0]
      : String(visitDate).trim();

    // If upsertByDate is true, update existing visit for this admission + date instead of creating duplicates
    if (upsertByDate) {
      const existingForDate = await prisma.$queryRawUnsafe<any[]>(
        `SELECT id FROM consultant_visits WHERE admissionId = ? AND DATE(visitDate) = DATE(?) ORDER BY createdAt ASC LIMIT 1`,
        admissionId,
        cleanDateStr
      );
      if (existingForDate.length > 0) {
        const existingId = existingForDate[0].id;
        const cleanUpsertTime = visitTime ? String(visitTime).trim() : null;
        if (cleanUpsertTime) {
          await prisma.$executeRawUnsafe(
            `UPDATE consultant_visits SET doctorId = ?, doctorName = ?, specialization = ?, visitTime = ?, updatedAt = NOW() WHERE id = ?`,
            doctorId || null,
            doctorName.trim(),
            specialization?.trim() || null,
            cleanUpsertTime,
            existingId
          );
        } else {
          await prisma.$executeRawUnsafe(
            `UPDATE consultant_visits SET doctorId = ?, doctorName = ?, specialization = ?, updatedAt = NOW() WHERE id = ?`,
            doctorId || null,
            doctorName.trim(),
            specialization?.trim() || null,
            existingId
          );
        }
        return NextResponse.json({
          success: true,
          updated: true,
          data: { id: existingId, doctorName: doctorName.trim(), visitDate: cleanDateStr, visitTime: cleanUpsertTime }
        });
      }
    }

    // Calculate dayNumber based on admissionDate and visitDate
    const admDate = new Date(admission.admissionDate);
    const admDateStr = admDate.toISOString().split('T')[0];
    const diffMs = new Date(cleanDateStr + 'T00:00:00Z').getTime() - new Date(admDateStr + 'T00:00:00Z').getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const dayNumber = Math.max(1, diffDays + 1);

    const visitId = crypto.randomUUID();
    const cleanTime = (visitTime || '').trim() || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    await prisma.$executeRawUnsafe(`
      INSERT INTO consultant_visits (
        id, admissionId, patientId, dayNumber, visitDate, visitTime,
        doctorId, doctorName, specialization, nurseStaffName, signature,
        visitType, remarks, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `,
      visitId,
      admissionId,
      patientId,
      dayNumber,
      cleanDateStr,
      cleanTime,
      doctorId || null,
      doctorName.trim(),
      specialization?.trim() || null,
      nurseStaffName?.trim() || null,
      signature?.trim() || nurseStaffName?.trim() || 'Staff Nurse',
      visitType || 'ROUTINE',
      remarks?.trim() || null
    );

    return NextResponse.json({
      success: true,
      message: 'Consultant visit recorded successfully',
      data: {
        id: visitId,
        admissionId,
        patientId,
        dayNumber,
        visitDate: cleanDateStr,
        visitTime: cleanTime,
        doctorName: doctorName.trim(),
        specialization,
        nurseStaffName,
        signature: signature || nurseStaffName,
        visitType,
        remarks,
      },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error in consultant-visits POST:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to save consultant visit' }, { status: 500 });
  }
}

async function _hms_PUT(request: NextRequest) {
  try {
    await ensureTable();
    const body = await request.json();
    const { id, visitDate, visitTime, doctorName, specialization, nurseStaffName, signature, visitType, remarks } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Visit ID is required' }, { status: 400 });
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (visitDate) {
      updates.push('visitDate = ?');
      values.push(new Date(visitDate).toISOString().split('T')[0]);
    }
    if (visitTime) {
      updates.push('visitTime = ?');
      values.push(visitTime.trim());
    }
    if (doctorName) {
      updates.push('doctorName = ?');
      values.push(doctorName.trim());
    }
    if (specialization !== undefined) {
      updates.push('specialization = ?');
      values.push(specialization?.trim() || null);
    }
    if (nurseStaffName !== undefined) {
      updates.push('nurseStaffName = ?');
      values.push(nurseStaffName?.trim() || null);
    }
    if (signature !== undefined) {
      updates.push('signature = ?');
      values.push(signature?.trim() || null);
    }
    if (visitType) {
      updates.push('visitType = ?');
      values.push(visitType);
    }
    if (remarks !== undefined) {
      updates.push('remarks = ?');
      values.push(remarks?.trim() || null);
    }

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: 'No fields to update' }, { status: 400 });
    }

    updates.push('updatedAt = NOW()');
    values.push(id);

    await prisma.$executeRawUnsafe(`
      UPDATE consultant_visits SET ${updates.join(', ')} WHERE id = ?
    `, ...values);

    return NextResponse.json({ success: true, message: 'Visit updated successfully' });
  } catch (error: any) {
    console.error('Error in consultant-visits PUT:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update visit' }, { status: 500 });
  }
}

async function _hms_DELETE(request: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Visit ID is required' }, { status: 400 });
    }

    await prisma.$executeRawUnsafe('DELETE FROM consultant_visits WHERE id = ?', id);

    return NextResponse.json({ success: true, message: 'Visit deleted successfully' });
  } catch (error: any) {
    console.error('Error in consultant-visits DELETE:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete visit' }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
