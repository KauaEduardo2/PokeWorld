-- Só cria tabelas. Desfazer: DROP TABLE sale_cards, sales, card_costs; apaga custos e vendas, exige backup antes.

-- CreateTable
CREATE TABLE `card_costs` (
    `business_id` VARCHAR(191) NOT NULL,
    `card_id` VARCHAR(64) NOT NULL,
    `unit_cost_cents` INTEGER NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `card_costs_card_id_idx`(`card_id`),
    PRIMARY KEY (`business_id`, `card_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales` (
    `business_id` VARCHAR(191) NOT NULL,
    `number` INTEGER UNSIGNED NOT NULL,
    `creation_key` CHAR(36) NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `customer_name` VARCHAR(100) NULL,
    `deck_name` VARCHAR(100) NOT NULL,
    `cover_card_id` VARCHAR(64) NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'quote',
    `quoted_on` DATE NOT NULL,
    `due_on` DATE NULL,
    `delivered_on` DATE NULL,
    `price_cents` INTEGER NOT NULL,
    `notes` VARCHAR(1000) NULL,
    `list_text` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `sales_business_id_status_idx`(`business_id`, `status`),
    INDEX `sales_business_id_delivered_on_idx`(`business_id`, `delivered_on`),
    INDEX `sales_cover_card_id_idx`(`cover_card_id`),
    UNIQUE INDEX `sales_business_id_creation_key_key`(`business_id`, `creation_key`),
    PRIMARY KEY (`business_id`, `number`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_cards` (
    `business_id` VARCHAR(191) NOT NULL,
    `sale_number` INTEGER UNSIGNED NOT NULL,
    `position` SMALLINT UNSIGNED NOT NULL,
    `original_line` TEXT NOT NULL,
    `quantity` TINYINT UNSIGNED NOT NULL,
    `card_id` VARCHAR(64) NULL,
    `chosen` BOOLEAN NOT NULL DEFAULT false,
    `card_name` VARCHAR(191) NULL,
    `set_code` VARCHAR(16) NULL,
    `card_number` VARCHAR(16) NULL,
    `unit_cost_cents` INTEGER NULL,

    INDEX `sale_cards_card_id_idx`(`card_id`),
    PRIMARY KEY (`business_id`, `sale_number`, `position`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `card_costs` ADD CONSTRAINT `card_costs_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `card_costs` ADD CONSTRAINT `card_costs_card_id_fkey` FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sales` ADD CONSTRAINT `sales_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sales` ADD CONSTRAINT `sales_cover_card_id_fkey` FOREIGN KEY (`cover_card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sale_cards` ADD CONSTRAINT `sale_cards_business_id_sale_number_fkey` FOREIGN KEY (`business_id`, `sale_number`) REFERENCES `sales`(`business_id`, `number`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sale_cards` ADD CONSTRAINT `sale_cards_card_id_fkey` FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Regras escritas à mão: o Prisma não gera CHECK.
ALTER TABLE `card_costs`
    ADD CONSTRAINT `card_costs_value_check` CHECK (`unit_cost_cents` BETWEEN 0 AND 99999999);

ALTER TABLE `sales`
    ADD CONSTRAINT `sales_price_check` CHECK (`price_cents` BETWEEN 0 AND 99999999),
    ADD CONSTRAINT `sales_status_check` CHECK (
        (`status` IN ('quote', 'assembling', 'done') AND `delivered_on` IS NULL)
        OR (`status` = 'delivered' AND `delivered_on` IS NOT NULL)
        OR `status` = 'cancelled'
    );

ALTER TABLE `sale_cards`
    ADD CONSTRAINT `sale_cards_quantity_check` CHECK (`card_id` IS NULL OR `quantity` > 0),
    ADD CONSTRAINT `sale_cards_chosen_check` CHECK (`chosen` = 0 OR `card_id` IS NOT NULL),
    -- Congelada por inteiro ou nada.
    ADD CONSTRAINT `sale_cards_frozen_check` CHECK (
        (`card_name` IS NULL AND `set_code` IS NULL AND `card_number` IS NULL AND `unit_cost_cents` IS NULL)
        OR (`card_id` IS NOT NULL AND `card_name` IS NOT NULL AND `set_code` IS NOT NULL AND `card_number` IS NOT NULL
            AND `unit_cost_cents` IS NOT NULL AND `unit_cost_cents` BETWEEN 0 AND 99999999)
    );
