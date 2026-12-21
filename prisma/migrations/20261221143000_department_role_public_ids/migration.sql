-- AlterTable
ALTER TABLE `departments` ADD COLUMN `public_id` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `job_roles` ADD COLUMN `public_id` VARCHAR(191) NULL;

-- Backfill existing department references without changing internal UUID identifiers.
UPDATE `departments` AS d
JOIN (
  SELECT `id`, CONCAT('DEP-', LPAD(ROW_NUMBER() OVER (ORDER BY `created_at`, `id`), 4, '0')) AS `public_id`
  FROM `departments`
) AS numbered ON numbered.`id` = d.`id`
SET d.`public_id` = numbered.`public_id`
WHERE d.`public_id` IS NULL;

UPDATE `job_roles` AS r
JOIN (
  SELECT `id`, CONCAT('ROLE-', LPAD(ROW_NUMBER() OVER (ORDER BY `created_at`, `id`), 4, '0')) AS `public_id`
  FROM `job_roles`
) AS numbered ON numbered.`id` = r.`id`
SET r.`public_id` = numbered.`public_id`
WHERE r.`public_id` IS NULL;

INSERT INTO `sequence_counters` (`name`, `value`)
SELECT 'DEP', COUNT(*) FROM `departments`
ON DUPLICATE KEY UPDATE `value` = GREATEST(`sequence_counters`.`value`, VALUES(`value`));

INSERT INTO `sequence_counters` (`name`, `value`)
SELECT 'ROLE', COUNT(*) FROM `job_roles`
ON DUPLICATE KEY UPDATE `value` = GREATEST(`sequence_counters`.`value`, VALUES(`value`));

ALTER TABLE `departments` MODIFY `public_id` VARCHAR(191) NOT NULL;
ALTER TABLE `job_roles` MODIFY `public_id` VARCHAR(191) NOT NULL;

CREATE UNIQUE INDEX `departments_public_id_key` ON `departments`(`public_id`);
CREATE UNIQUE INDEX `job_roles_public_id_key` ON `job_roles`(`public_id`);
