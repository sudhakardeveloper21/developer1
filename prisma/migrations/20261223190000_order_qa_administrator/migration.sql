-- AlterTable
ALTER TABLE `orders` ADD COLUMN `assigned_qa_administrator_id` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `orders_assigned_qa_administrator_id_idx` ON `orders`(`assigned_qa_administrator_id`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_assigned_qa_administrator_id_fkey` FOREIGN KEY (`assigned_qa_administrator_id`) REFERENCES `administrator_profiles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
