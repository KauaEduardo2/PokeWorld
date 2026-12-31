-- CreateTable
CREATE TABLE `card_sets` (
    `id` VARCHAR(32) NOT NULL,
    `name_en` VARCHAR(191) NOT NULL,
    `name_pt` VARCHAR(191) NOT NULL,
    `code` VARCHAR(16) NOT NULL,
    `release_date` DATE NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cards` (
    `id` VARCHAR(64) NOT NULL,
    `set_id` VARCHAR(32) NOT NULL,
    `number` VARCHAR(16) NOT NULL,
    `name_en` VARCHAR(191) NOT NULL,
    `name_pt` VARCHAR(191) NOT NULL,
    `category` VARCHAR(16) NOT NULL,
    `regulation_mark` VARCHAR(4) NULL,
    `is_basic_energy` BOOLEAN NOT NULL DEFAULT false,
    `artwork_id` INTEGER NULL,
    `energy_type` VARCHAR(16) NULL,
    `image_url` VARCHAR(255) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cards_set_id_number_key`(`set_id`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `format_rotations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `effective_from` DATE NOT NULL,
    `source_url` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `format_rotations_effective_from_key`(`effective_from`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `format_rotation_marks` (
    `rotation_id` INTEGER NOT NULL,
    `mark` VARCHAR(4) NOT NULL,

    PRIMARY KEY (`rotation_id`, `mark`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cards` ADD CONSTRAINT `cards_set_id_fkey` FOREIGN KEY (`set_id`) REFERENCES `card_sets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `format_rotation_marks` ADD CONSTRAINT `format_rotation_marks_rotation_id_fkey` FOREIGN KEY (`rotation_id`) REFERENCES `format_rotations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Rotação em vigor no formato Padrão. Uma nova entra como linha nova, com a data em que passa a valer.
INSERT INTO `format_rotations` (`id`, `effective_from`, `source_url`)
VALUES (1, '2026-04-10', 'https://www.pokemon.com/us/news/2026-pokemon-tcg-standard-format-rotation-announcement');
INSERT INTO `format_rotation_marks` (`rotation_id`, `mark`) VALUES (1, 'H'), (1, 'I'), (1, 'J');
