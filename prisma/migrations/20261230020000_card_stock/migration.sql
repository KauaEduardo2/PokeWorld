-- Só cria tabelas. Desfazer: DROP TABLE stock_movements, card_stock; apaga o estoque e o histórico, exige backup antes.

-- CreateTable
CREATE TABLE `card_stock` (
    `business_id` VARCHAR(191) NOT NULL,
    `card_id` VARCHAR(64) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `card_stock_card_id_idx`(`card_id`),
    PRIMARY KEY (`business_id`, `card_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_movements` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `business_id` VARCHAR(191) NOT NULL,
    `card_id` VARCHAR(64) NOT NULL,
    `delta` INTEGER NOT NULL,
    `balance_after` INTEGER UNSIGNED NOT NULL,
    `reason` VARCHAR(16) NOT NULL,
    `sale_number` INTEGER UNSIGNED NULL,
    `operation_key` CHAR(36) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stock_movements_business_id_id_idx`(`business_id`, `id`),
    INDEX `stock_movements_business_id_card_id_id_idx`(`business_id`, `card_id`, `id`),
    INDEX `stock_movements_business_id_sale_number_idx`(`business_id`, `sale_number`),
    INDEX `stock_movements_user_id_idx`(`user_id`),
    UNIQUE INDEX `stock_movements_business_id_operation_key_card_id_key`(`business_id`, `operation_key`, `card_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `card_stock` ADD CONSTRAINT `card_stock_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `card_stock` ADD CONSTRAINT `card_stock_card_id_fkey` FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_business_id_card_id_fkey` FOREIGN KEY (`business_id`, `card_id`) REFERENCES `card_stock`(`business_id`, `card_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_business_id_sale_number_fkey` FOREIGN KEY (`business_id`, `sale_number`) REFERENCES `sales`(`business_id`, `number`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Regras escritas à mão: o Prisma não gera CHECK.
ALTER TABLE `card_stock`
    ADD CONSTRAINT `card_stock_quantity_check` CHECK (`quantity` <= 9999);

ALTER TABLE `stock_movements`
    ADD CONSTRAINT `stock_movements_delta_check` CHECK (`delta` <> 0),
    ADD CONSTRAINT `stock_movements_balance_check` CHECK (`balance_after` <= 9999 AND CAST(`balance_after` AS SIGNED) - `delta` BETWEEN 0 AND 9999),
    ADD CONSTRAINT `stock_movements_reason_check` CHECK (
        (`reason` IN ('manual', 'count', 'list') AND `sale_number` IS NULL)
        OR (`reason` = 'sale' AND `sale_number` IS NOT NULL AND `delta` < 0)
        OR (`reason` = 'sale_return' AND `sale_number` IS NOT NULL AND `delta` > 0)
    );
