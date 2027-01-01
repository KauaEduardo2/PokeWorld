-- Só cria uma tabela. Desfazer: DROP TABLE sale_picks; perde o que já foi separado nas montagens em andamento, e nada mais.

-- CreateTable
CREATE TABLE `sale_picks` (
    `business_id` VARCHAR(191) NOT NULL,
    `sale_number` INTEGER UNSIGNED NOT NULL,
    `card_id` VARCHAR(64) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `sale_picks_card_id_idx`(`card_id`),
    PRIMARY KEY (`business_id`, `sale_number`, `card_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sale_picks` ADD CONSTRAINT `sale_picks_business_id_sale_number_fkey` FOREIGN KEY (`business_id`, `sale_number`) REFERENCES `sales`(`business_id`, `number`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sale_picks` ADD CONSTRAINT `sale_picks_card_id_fkey` FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Regra escrita à mão: o Prisma não gera CHECK. Sem cópias separadas, a linha não existe.
ALTER TABLE `sale_picks`
    ADD CONSTRAINT `sale_picks_quantity_check` CHECK (`quantity` BETWEEN 1 AND 9999);
