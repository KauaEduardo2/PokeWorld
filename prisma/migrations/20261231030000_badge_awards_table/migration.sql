-- A migração anterior (badge_awards) foi aplicada sem o comando, por engano: a tabela nasce nesta.
-- Só cria uma tabela. Desfazer: DROP TABLE badge_awards; perde as insígnias ganhas, as datas e quais já foram comemoradas.

-- CreateTable
CREATE TABLE `badge_awards` (
    `business_id` VARCHAR(191) NOT NULL,
    `badge` VARCHAR(32) NOT NULL,
    `earned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `celebrated_at` DATETIME(3) NULL,

    PRIMARY KEY (`business_id`, `badge`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `badge_awards` ADD CONSTRAINT `badge_awards_business_id_fkey` FOREIGN KEY (`business_id`) REFERENCES `businesses`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;
