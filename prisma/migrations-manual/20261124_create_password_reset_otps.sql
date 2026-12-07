-- Manual Migration: Create password_reset_otps table for secure OTP management [M1]
-- Target: Remote MySQL Server
-- Purpose: Persist SHA-256 hashed OTPs with expiry, max verification attempts, and auditability.

CREATE TABLE IF NOT EXISTS `password_reset_otps` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `identifier` VARCHAR(191) NOT NULL,
  `mobile` VARCHAR(50) NOT NULL,
  `otpHash` VARCHAR(255) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `maxAttempts` INT NOT NULL DEFAULT 5,
  `expiresAt` DATETIME(3) NOT NULL,
  `verifiedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `password_reset_otps_identifier_idx` (`identifier`),
  INDEX `password_reset_otps_mobile_idx` (`mobile`),
  INDEX `password_reset_otps_expiresAt_idx` (`expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
