-- Só cria uma tabela. Desfazer: DROP TABLE mascots; perde o Pokémon escolhido e quais evoluções já foram comemoradas.

-- CreateTable
CREATE TABLE `mascots` (
    `business_id` VARCHAR(191) NOT NULL,
    `pokemon` VARCHAR(32) NOT NULL,
    `stage` TINYINT UNSIGNED NOT NULL,
    `celebrated_stage` TINYINT UNSIGNED NOT NULL,

    PRIMARY KEY (`business_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mascots` ADD CONSTRAINT `mascots_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Regra escrita à mão: o Prisma não gera CHECK.
ALTER TABLE `mascots`
    ADD CONSTRAINT `mascots_stage_check` CHECK (`stage` BETWEEN 1 AND 3 AND `celebrated_stage` BETWEEN 1 AND `stage`);
