import { prisma } from '@/lib/prisma';

let appointmentsTableInitialized = false;

export async function ensureAppointmentsTable() {
  if (appointmentsTableInitialized) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS hospital_appointments (
        id VARCHAR(36) PRIMARY KEY,
        patientId VARCHAR(36) NULL,
        doctorId VARCHAR(36) NOT NULL,
        appointmentDate DATE NOT NULL,
        appointmentTime VARCHAR(20) NOT NULL,
        durationMinutes INT NOT NULL DEFAULT 30,
        title VARCHAR(20) NULL,
        visitorName VARCHAR(255) NOT NULL,
        visitorMobile VARCHAR(30) NOT NULL,
        alternatePhone VARCHAR(30) NULL,
        visitorEmail VARCHAR(255) NULL,
        visitorAge VARCHAR(30) NULL,
        visitorGender VARCHAR(20) NULL,
        bookingType VARCHAR(50) NOT NULL DEFAULT 'Call',
        purpose VARCHAR(100) NOT NULL DEFAULT 'Consultation',
        source VARCHAR(100) NULL,
        referenceDetails VARCHAR(255) NULL,
        tag VARCHAR(100) NULL,
        notes TEXT NULL,
        isRecurring TINYINT(1) NOT NULL DEFAULT 0,
        anySlot TINYINT(1) NOT NULL DEFAULT 0,
        status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
        opVisitId VARCHAR(36) NULL,
        tokenNumber INT NULL,
        cancelReason TEXT NULL,
        checkedInAt DATETIME NULL,
        createdBy VARCHAR(100) NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_appt_date (appointmentDate),
        INDEX idx_appt_doctor (doctorId),
        INDEX idx_appt_patient (patientId),
        INDEX idx_appt_status (status),
        INDEX idx_appt_op_visit (opVisitId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    appointmentsTableInitialized = true;
  } catch (err) {
    console.warn('ensureAppointmentsTable warning:', err);
  }
}
