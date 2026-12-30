-- Acrescenta uma coluna opcional, preenchida por "npm run cards:sync". Desfazer: ALTER TABLE card_sets DROP COLUMN printed_total.

-- AlterTable
ALTER TABLE `card_sets` ADD COLUMN `printed_total` SMALLINT UNSIGNED NULL;

