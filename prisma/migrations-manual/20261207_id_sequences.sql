-- =============================================================================
-- Atomic Sequence Counter Table for Lock-Free ID & Bill Numbering (Phase 3)
-- =============================================================================
-- Eliminates `SELECT MAX(...) FROM patients FOR UPDATE` table locks and race
-- conditions on PAT, EMP, OPB, IPB, INV, REQ, INC number generation.
-- =============================================================================

CREATE TABLE IF NOT EXISTS `hms_id_sequences` (
    `seq_key` VARCHAR(100) NOT NULL PRIMARY KEY,
    `current_val` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
