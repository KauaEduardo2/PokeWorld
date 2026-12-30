-- Acrescenta uma coluna opcional, preenchida por "npm run cards:sync". Desfazer: ALTER TABLE cards DROP COLUMN gameplay_key.

-- AlterTable
ALTER TABLE `cards` ADD COLUMN `gameplay_key` CHAR(16) NULL;
