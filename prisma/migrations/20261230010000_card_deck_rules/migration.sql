-- Acrescenta três colunas opcionais, preenchidas por "npm run cards:sync".
-- Desfazer: ALTER TABLE cards DROP COLUMN stage, DROP COLUMN trainer_type, DROP COLUMN is_ace_spec.

-- AlterTable
ALTER TABLE `cards` ADD COLUMN `is_ace_spec` BOOLEAN NULL,
    ADD COLUMN `stage` VARCHAR(16) NULL,
    ADD COLUMN `trainer_type` VARCHAR(16) NULL;
