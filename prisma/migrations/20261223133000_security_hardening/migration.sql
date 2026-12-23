-- AlterTable
ALTER TABLE `users`
  ADD COLUMN `protected_account` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `mfa_enabled` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `mfa_secret` TEXT NULL,
  ADD COLUMN `mfa_confirmed_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `mfa_recovery_codes` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `code_hash` VARCHAR(191) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `mfa_recovery_codes_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `security_audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(191) NULL,
    `subject_id` VARCHAR(191) NULL,
    `event` VARCHAR(191) NOT NULL,
    `outcome` VARCHAR(191) NOT NULL DEFAULT 'success',
    `ip_address` VARCHAR(191) NOT NULL DEFAULT '',
    `user_agent` VARCHAR(191) NOT NULL DEFAULT '',
    `request_id` VARCHAR(191) NOT NULL DEFAULT '',
    `metadata` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `security_audit_logs_created_at_idx`(`created_at`),
    INDEX `security_audit_logs_event_idx`(`event`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_throttles` (
    `id` VARCHAR(191) NOT NULL,
    `failures` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `updated_at` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Mark the verified existing Super Admin whose email contains the account reference.
UPDATE `users`
SET `protected_account` = true
WHERE `email` = '180030633cse@gmail.com'
  AND `role` = 'SUPER_ADMIN'
  AND `deleted_at` IS NULL;

ALTER TABLE `mfa_recovery_codes`
  ADD CONSTRAINT `mfa_recovery_codes_user_id_fkey`
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
