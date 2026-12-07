-- Manual Performance Migration: Composite Indexes for High-Traffic Queries [Phase 8]
-- Target: Remote MySQL Server
-- Purpose: Accelerate filtering on foreign keys, status, dates, and search columns to eliminate slow scans.

-- 1. Patients Table Indexes
CREATE INDEX IF NOT EXISTS `idx_patients_phone` ON `patients` (`phone`);
CREATE INDEX IF NOT EXISTS `idx_patients_created_at` ON `patients` (`createdAt`);
CREATE INDEX IF NOT EXISTS `idx_patients_name` ON `patients` (`lastName`, `firstName`);

-- 2. Admissions Table Indexes
CREATE INDEX IF NOT EXISTS `idx_admissions_patient_status` ON `admissions` (`patientId`, `status`);
CREATE INDEX IF NOT EXISTS `idx_admissions_status_created` ON `admissions` (`status`, `createdAt`);
CREATE INDEX IF NOT EXISTS `idx_admissions_ward_bed` ON `admissions` (`wardId`, `bedId`);

-- 3. OP Visits Table Indexes
CREATE INDEX IF NOT EXISTS `idx_op_visits_patient_status` ON `op_visits` (`patientId`, `status`);
CREATE INDEX IF NOT EXISTS `idx_op_visits_doctor_date` ON `op_visits` (`doctorId`, `visitDate`);
CREATE INDEX IF NOT EXISTS `idx_op_visits_status_created` ON `op_visits` (`status`, `createdAt`);

-- 4. Bills Table Indexes
CREATE INDEX IF NOT EXISTS `idx_bills_patient_status` ON `bills` (`patientId`, `paymentStatus`);
CREATE INDEX IF NOT EXISTS `idx_bills_type_created` ON `bills` (`billType`, `createdAt`);
CREATE INDEX IF NOT EXISTS `idx_bills_number` ON `bills` (`billNumber`);

-- 5. Cashier Payment Requests Indexes
CREATE INDEX IF NOT EXISTS `idx_cashier_req_status_created` ON `cashier_payment_requests` (`status`, `createdAt`);
CREATE INDEX IF NOT EXISTS `idx_cashier_req_patient` ON `cashier_payment_requests` (`patientId`);

-- 6. Inpatient Sub-Table Foreign Key Indexes
CREATE INDEX IF NOT EXISTS `idx_ip_meds_admission_status` ON `ip_medications` (`admissionId`, `status`);
CREATE INDEX IF NOT EXISTS `idx_ip_procedures_admission_date` ON `ip_procedures` (`admissionId`, `procedureDate`);
CREATE INDEX IF NOT EXISTS `idx_ip_consumables_admission_created` ON `ip_consumables` (`admissionId`, `createdAt`);
