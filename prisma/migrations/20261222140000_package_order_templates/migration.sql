-- AlterTable
ALTER TABLE `client_profiles` ADD COLUMN `company_logo` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `package_order_templates` (
    `id` VARCHAR(191) NOT NULL,
    `package_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `deliverable_requirements` TEXT NOT NULL,
    `turnaround_days` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `package_order_templates_package_id_idx`(`package_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `subscription_id` VARCHAR(191) NULL,
    ADD COLUMN `package_order_template_id` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `orders_subscription_id_idx` ON `orders`(`subscription_id`);

-- CreateIndex
CREATE INDEX `orders_package_order_template_id_idx` ON `orders`(`package_order_template_id`);

-- AddForeignKey
ALTER TABLE `package_order_templates` ADD CONSTRAINT `package_order_templates_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_subscription_id_fkey` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_package_order_template_id_fkey` FOREIGN KEY (`package_order_template_id`) REFERENCES `package_order_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
