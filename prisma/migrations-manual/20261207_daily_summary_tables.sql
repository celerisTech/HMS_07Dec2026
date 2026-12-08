-- Phase 7: Pre-aggregated Daily Summary Table for 10M+ Record Reporting & Reconcilable Financials
-- Idempotent migration: safe to run multiple times without altering existing core transactional tables.

CREATE TABLE IF NOT EXISTS hms_daily_summary (
    summary_date DATE NOT NULL PRIMARY KEY,
    total_patients INT NOT NULL DEFAULT 0,
    op_visits_total INT NOT NULL DEFAULT 0,
    op_visits_new INT NOT NULL DEFAULT 0,
    op_visits_returning INT NOT NULL DEFAULT 0,
    ip_admissions INT NOT NULL DEFAULT 0,
    ip_discharges INT NOT NULL DEFAULT 0,
    bills_op_count INT NOT NULL DEFAULT 0,
    bills_ip_count INT NOT NULL DEFAULT 0,
    bills_pending_count INT NOT NULL DEFAULT 0,
    billed_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    paid_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    pending_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    op_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    ip_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    lab_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    lab_total INT NOT NULL DEFAULT 0,
    lab_completed INT NOT NULL DEFAULT 0,
    lab_pending INT NOT NULL DEFAULT 0,
    lab_cancelled INT NOT NULL DEFAULT 0,
    appt_scheduled INT NOT NULL DEFAULT 0,
    appt_checked_in INT NOT NULL DEFAULT 0,
    appt_completed INT NOT NULL DEFAULT 0,
    appt_cancelled INT NOT NULL DEFAULT 0,
    reconciled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_daily_summary_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
