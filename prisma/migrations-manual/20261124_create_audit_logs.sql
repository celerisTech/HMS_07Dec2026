-- Manual Migration: Create audit_logs table for comprehensive action tracking [H6]
-- Target: Remote MySQL Server
-- Purpose: Tamper-evident, queryable audit trail for login, logout, billing, prescriptions, clinical records, and administrative changes.

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NULL,
  `username` VARCHAR(191) NULL,
  `role` VARCHAR(191) NULL,
  `action` VARCHAR(191) NOT NULL,
  `entity` VARCHAR(191) NOT NULL,
  `entityId` VARCHAR(191) NULL,
  `before` JSON NULL,
  `after` JSON NULL,
  `ip` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `audit_logs_entity_idx` (`entity`),
  INDEX `audit_logs_createdAt_idx` (`createdAt`),
  INDEX `audit_logs_userId_idx` (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
