-- =============================================================================
-- Enterprise 10M+ Scale MySQL 8.0 Performance Index Migration (Phase 2)
-- =============================================================================
-- Verified against live information_schema.STATISTICS and prisma/schema.prisma.
-- Idempotent for MySQL 8.0 (uses INFORMATION_SCHEMA check instead of MariaDB
-- `CREATE INDEX IF NOT EXISTS`, which fails on MySQL 8.0).
-- Zero business logic or column mutations.
-- =============================================================================

DROP PROCEDURE IF EXISTS `hms_add_index_if_missing`;
DELIMITER $$
CREATE PROCEDURE `hms_add_index_if_missing`(
    IN p_table VARCHAR(64),
    IN p_index VARCHAR(64),
    IN p_index_ddl TEXT
)
BEGIN
    DECLARE v_table_exists INT DEFAULT 0;
    DECLARE v_index_exists INT DEFAULT 0;

    SELECT COUNT(*) INTO v_table_exists
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table;

    IF v_table_exists > 0 THEN
        SELECT COUNT(*) INTO v_index_exists
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND INDEX_NAME = p_index;

        IF v_index_exists = 0 THEN
            SET @ddl = p_index_ddl;
            PREPARE stmt FROM @ddl;
            EXECUTE stmt;
            DEALLOCATE PREPARE stmt;
        END IF;
    END IF;
END$$
DELIMITER ;

-- 1. Patients: Keyset pagination, alternate phone lookup, and FULLTEXT name search
CALL hms_add_index_if_missing('patients', 'idx_patients_created_id',
    'ALTER TABLE `patients` ADD INDEX `idx_patients_created_id` (`createdAt` DESC, `id` DESC)');
CALL hms_add_index_if_missing('patients', 'idx_patients_alt_phone',
    'ALTER TABLE `patients` ADD INDEX `idx_patients_alt_phone` (`alternatePhone`)');
CALL hms_add_index_if_missing('patients', 'ft_patients_name',
    'ALTER TABLE `patients` ADD FULLTEXT INDEX `ft_patients_name` (`firstName`, `lastName`)');

-- 2. OP Visits: Patient timeline, daily station queue, status+createdAt
CALL hms_add_index_if_missing('op_visits', 'idx_op_visits_patient_date',
    'ALTER TABLE `op_visits` ADD INDEX `idx_op_visits_patient_date` (`patientId`, `visitDate` DESC)');
CALL hms_add_index_if_missing('op_visits', 'idx_op_visits_date_station_status',
    'ALTER TABLE `op_visits` ADD INDEX `idx_op_visits_date_station_status` (`visitDate`, `currentStation`, `status`)');
CALL hms_add_index_if_missing('op_visits', 'idx_op_visits_status_created',
    'ALTER TABLE `op_visits` ADD INDEX `idx_op_visits_status_created` (`status`, `createdAt`)');
CALL hms_add_index_if_missing('op_visits', 'idx_op_visits_date_token',
    'ALTER TABLE `op_visits` ADD INDEX `idx_op_visits_date_token` (`visitDate` DESC, `tokenNumber` ASC)');
CALL hms_add_index_if_missing('op_visits', 'idx_op_visits_date_doctor',
    'ALTER TABLE `op_visits` ADD INDEX `idx_op_visits_date_doctor` (`visitDate`, `doctorId`)');

-- 3. Admissions: Patient admission history, room/bed lookup, discharge analytics
CALL hms_add_index_if_missing('admissions', 'idx_admissions_patient_status_date',
    'ALTER TABLE `admissions` ADD INDEX `idx_admissions_patient_status_date` (`patientId`, `status`, `admissionDate` DESC)');
CALL hms_add_index_if_missing('admissions', 'idx_admissions_room_bed',
    'ALTER TABLE `admissions` ADD INDEX `idx_admissions_room_bed` (`roomNumber`, `bedNumber`)');
CALL hms_add_index_if_missing('admissions', 'idx_admissions_status_discharge',
    'ALTER TABLE `admissions` ADD INDEX `idx_admissions_status_discharge` (`status`, `dischargeDate`)');
CALL hms_add_index_if_missing('admissions', 'idx_admissions_date',
    'ALTER TABLE `admissions` ADD INDEX `idx_admissions_date` (`admissionDate`)');

-- 4. Bills: Analytics by createdAt, patient outstanding bills, type+status+date
CALL hms_add_index_if_missing('bills', 'idx_bills_created_type',
    'ALTER TABLE `bills` ADD INDEX `idx_bills_created_type` (`createdAt`, `billType`)');
CALL hms_add_index_if_missing('bills', 'idx_bills_patient_status_date',
    'ALTER TABLE `bills` ADD INDEX `idx_bills_patient_status_date` (`patientId`, `paymentStatus`, `billDate` DESC)');
CALL hms_add_index_if_missing('bills', 'idx_bills_type_status_date',
    'ALTER TABLE `bills` ADD INDEX `idx_bills_type_status_date` (`billType`, `paymentStatus`, `billDate` DESC)');
CALL hms_add_index_if_missing('bills', 'idx_bills_status_balance',
    'ALTER TABLE `bills` ADD INDEX `idx_bills_status_balance` (`paymentStatus`, `balanceAmount`)');

-- 5. Cashier Payment Requests: Patient pending lookup & type/status queue
CALL hms_add_index_if_missing('cashier_payment_requests', 'idx_cpr_patient_status',
    'ALTER TABLE `cashier_payment_requests` ADD INDEX `idx_cpr_patient_status` (`patientId`, `status`, `createdAt` DESC)');
CALL hms_add_index_if_missing('cashier_payment_requests', 'idx_cpr_type_status_created',
    'ALTER TABLE `cashier_payment_requests` ADD INDEX `idx_cpr_type_status_created` (`requestType`, `status`, `createdAt` DESC)');

-- 6. Diagnostics: Patient pending orders & analytics date scan elimination
CALL hms_add_index_if_missing('diagnostic_orders', 'idx_diag_orders_patient_status',
    'ALTER TABLE `diagnostic_orders` ADD INDEX `idx_diag_orders_patient_status` (`patientId`, `status`, `createdAt` DESC)');
CALL hms_add_index_if_missing('diagnostic_order_items', 'idx_diag_items_created_status',
    'ALTER TABLE `diagnostic_order_items` ADD INDEX `idx_diag_items_created_status` (`createdAt`, `status`)');
CALL hms_add_index_if_missing('diagnostic_order_items', 'idx_diag_items_created_cover',
    'ALTER TABLE `diagnostic_order_items` ADD INDEX `idx_diag_items_created_cover` (`createdAt`, `scanType`, `bodyPart`, `status`, `cost`)');

-- 7. OP Prescription Items: Top medicines analytics covering index
CALL hms_add_index_if_missing('op_prescription_items', 'idx_op_rx_items_created_med',
    'ALTER TABLE `op_prescription_items` ADD INDEX `idx_op_rx_items_created_med` (`createdAt`, `medicineName`)');

-- 8. Inpatient Clinical Sub-Tables: Composite (admissionId, date) indexes
CALL hms_add_index_if_missing('daily_observations', 'idx_daily_obs_adm_date',
    'ALTER TABLE `daily_observations` ADD INDEX `idx_daily_obs_adm_date` (`admissionId`, `observationDate` DESC)');
CALL hms_add_index_if_missing('nursing_notes', 'idx_nursing_notes_adm_date',
    'ALTER TABLE `nursing_notes` ADD INDEX `idx_nursing_notes_adm_date` (`admissionId`, `noteDate` DESC)');
CALL hms_add_index_if_missing('doctor_notes', 'idx_doctor_notes_adm_day',
    'ALTER TABLE `doctor_notes` ADD INDEX `idx_doctor_notes_adm_day` (`admissionId`, `dayNumber`, `roundDate`)');
CALL hms_add_index_if_missing('ip_medications', 'idx_ip_meds_adm_created',
    'ALTER TABLE `ip_medications` ADD INDEX `idx_ip_meds_adm_created` (`admissionId`, `createdAt` DESC)');
CALL hms_add_index_if_missing('ip_procedures', 'idx_ip_proc_adm_date',
    'ALTER TABLE `ip_procedures` ADD INDEX `idx_ip_proc_adm_date` (`admissionId`, `procedureDate` DESC)');
CALL hms_add_index_if_missing('ip_consumables', 'idx_ip_cons_adm_created',
    'ALTER TABLE `ip_consumables` ADD INDEX `idx_ip_cons_adm_created` (`admissionId`, `createdAt` DESC)');

-- 9. Wards / Rooms / Beds lookups
CALL hms_add_index_if_missing('rooms', 'idx_rooms_number',
    'ALTER TABLE `rooms` ADD INDEX `idx_rooms_number` (`roomNumber`)');
CALL hms_add_index_if_missing('beds', 'idx_beds_room_bed',
    'ALTER TABLE `beds` ADD INDEX `idx_beds_room_bed` (`roomId`, `bedNumber`)');
CALL hms_add_index_if_missing('beds', 'idx_beds_status',
    'ALTER TABLE `beds` ADD INDEX `idx_beds_status` (`status`)');

-- 10. Non-Prisma operational tables: Appointments & Audit Logs
CALL hms_add_index_if_missing('hospital_appointments', 'idx_appt_doc_date_status',
    'ALTER TABLE `hospital_appointments` ADD INDEX `idx_appt_doc_date_status` (`doctorId`, `appointmentDate`, `status`)');
CALL hms_add_index_if_missing('audit_logs', 'idx_audit_entity_created',
    'ALTER TABLE `audit_logs` ADD INDEX `idx_audit_entity_created` (`entity`, `createdAt` DESC)');
CALL hms_add_index_if_missing('audit_logs', 'idx_audit_user_created',
    'ALTER TABLE `audit_logs` ADD INDEX `idx_audit_user_created` (`userId`, `createdAt` DESC)');

DROP PROCEDURE IF EXISTS `hms_add_index_if_missing`;

-- =============================================================================
-- Note on Duplicate Existing Indexes Observed on Live DB (Optional Cleanup):
--   - payments: idx_payments_date duplicates payments_paymentDate_idx
--   - billing_ledgers: idx_ledger_name duplicates idx_ledgers_name
--   - billing_purchase_payments: idx_purch_pay_bill duplicates idx_purchase_payments_bill
--   - billing_sales_bills: idx_sales_bills_customer_id duplicates idx_sales_customer
--   - billing_sales_payments: idx_sales_pay_bill duplicates idx_sales_payments_bill
--   - icd10_codes: code duplicates idx_icd_code
--   - newborn_records: babyUhid duplicates idx_newborn_uhid
--   - patient_grievances: ticket_number duplicates idx_grv_ticket
-- Keep these reviewed before dropping to verify no external billing app relies on index hints.
-- =============================================================================
