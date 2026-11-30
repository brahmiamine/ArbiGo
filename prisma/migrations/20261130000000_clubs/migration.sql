CREATE TABLE `Club` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `logoId` VARCHAR(36) NULL,

    UNIQUE INDEX `Club_userId_name_key`(`userId`, `name`),
    PRIMARY KEY (`id`),
    CONSTRAINT `Club_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Clubs of the existing matches; the unique key keeps the first row, so a row with a logo wins.
INSERT IGNORE INTO `Club` (`id`, `userId`, `name`, `logoId`)
SELECT UUID(), `userId`, `name`, `logoId`
FROM (
    SELECT `userId`, `kickoffAt`,
        TRIM(REGEXP_REPLACE(JSON_VALUE(`state`, '$.homeTeam'), '[[:space:]]+', ' ')) AS `name`,
        JSON_VALUE(`state`, '$.homeLogoId') AS `logoId`
    FROM `Match`
    UNION ALL
    SELECT `userId`, `kickoffAt`,
        TRIM(REGEXP_REPLACE(JSON_VALUE(`state`, '$.awayTeam'), '[[:space:]]+', ' ')),
        JSON_VALUE(`state`, '$.awayLogoId')
    FROM `Match`
) AS `sides`
WHERE `name` <> ''
ORDER BY `logoId` IS NULL, `kickoffAt` DESC;
