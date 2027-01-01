-- Cria duas tabelas e uma coluna opcional; nenhum dado existente muda.
-- Desfazer (apaga as compras; exige backup antes, e só dá com o histórico sem os motivos de compra):
--   ALTER TABLE stock_movements DROP FOREIGN KEY stock_movements_business_id_purchase_number_fkey,
--     DROP INDEX stock_movements_business_id_purchase_number_idx, DROP CONSTRAINT stock_movements_origin_check, DROP COLUMN purchase_number,
--     ADD CONSTRAINT stock_movements_reason_check (a regra de 20261230020000_card_stock);
--   DROP TABLE purchase_cards, purchases;

-- CreateTable
CREATE TABLE `purchases` (
    `business_id` VARCHAR(191) NOT NULL,
    `number` INTEGER UNSIGNED NOT NULL,
    `creation_key` CHAR(36) NOT NULL,
    `shipping_cents` INTEGER NOT NULL DEFAULT 0,
    `user_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `undone_at` DATETIME(3) NULL,

    INDEX `purchases_user_id_idx`(`user_id`),
    UNIQUE INDEX `purchases_business_id_creation_key_key`(`business_id`, `creation_key`),
    PRIMARY KEY (`business_id`, `number`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_cards` (
    `business_id` VARCHAR(191) NOT NULL,
    `purchase_number` INTEGER UNSIGNED NOT NULL,
    `card_id` VARCHAR(64) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `unit_cost_cents` INTEGER NOT NULL,
    `previous_cost_cents` INTEGER NULL,

    INDEX `purchase_cards_card_id_idx`(`card_id`),
    PRIMARY KEY (`business_id`, `purchase_number`, `card_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `purchases` ADD CONSTRAINT `purchases_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchases` ADD CONSTRAINT `purchases_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_cards` ADD CONSTRAINT `purchase_cards_business_id_purchase_number_fkey` FOREIGN KEY (`business_id`, `purchase_number`) REFERENCES `purchases`(`business_id`, `number`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_cards` ADD CONSTRAINT `purchase_cards_card_id_fkey` FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Regras escritas à mão: o Prisma não gera CHECK.
ALTER TABLE `purchases`
    ADD CONSTRAINT `purchases_shipping_check` CHECK (`shipping_cents` BETWEEN 0 AND 99999999);

ALTER TABLE `purchase_cards`
    ADD CONSTRAINT `purchase_cards_quantity_check` CHECK (`quantity` BETWEEN 1 AND 9999),
    ADD CONSTRAINT `purchase_cards_cost_check` CHECK (`unit_cost_cents` BETWEEN 0 AND 99999999),
    ADD CONSTRAINT `purchase_cards_previous_check` CHECK (`previous_cost_cents` IS NULL OR `previous_cost_cents` BETWEEN 0 AND 99999999);

-- Tabela em uso: tudo em um comando só, para não ficar pela metade.
-- A regra dos motivos troca de nome porque a antiga sai no mesmo comando.
ALTER TABLE `stock_movements`
    ADD COLUMN `purchase_number` INTEGER UNSIGNED NULL,
    ADD INDEX `stock_movements_business_id_purchase_number_idx`(`business_id`, `purchase_number`),
    ADD CONSTRAINT `stock_movements_business_id_purchase_number_fkey` FOREIGN KEY (`business_id`, `purchase_number`) REFERENCES `purchases`(`business_id`, `number`) ON DELETE RESTRICT ON UPDATE RESTRICT,
    DROP CONSTRAINT `stock_movements_reason_check`,
    ADD CONSTRAINT `stock_movements_origin_check` CHECK (
        (`reason` IN ('manual', 'count', 'list') AND `sale_number` IS NULL AND `purchase_number` IS NULL)
        OR (`reason` = 'sale' AND `sale_number` IS NOT NULL AND `purchase_number` IS NULL AND `delta` < 0)
        OR (`reason` = 'sale_return' AND `sale_number` IS NOT NULL AND `purchase_number` IS NULL AND `delta` > 0)
        OR (`reason` = 'purchase' AND `purchase_number` IS NOT NULL AND `sale_number` IS NULL AND `delta` > 0)
        OR (`reason` = 'purchase_undo' AND `purchase_number` IS NOT NULL AND `sale_number` IS NULL AND `delta` < 0)
    );
