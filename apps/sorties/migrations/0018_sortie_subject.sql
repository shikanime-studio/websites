-- What a sortie is about, in any app of the studio. It was only a convention of
-- Reiya, in a column of the sortie.
CREATE TABLE `sortie_subject` (
    `sortie_id` text NOT NULL,
    `client_id` text NOT NULL,
    `subject_key` text NOT NULL,
    `created_at` integer DEFAULT (unixepoch()) NOT NULL,
    PRIMARY KEY (`sortie_id`, `client_id`, `subject_key`),
    FOREIGN KEY (`sortie_id`) REFERENCES `sortie` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `sortie_subject_key` ON `sortie_subject` (
    `client_id`, `subject_key`
);
--> statement-breakpoint
INSERT INTO `sortie_subject` (
    `sortie_id`, `client_id`, `subject_key`, `created_at`
)
SELECT
    `id` AS `sortie_id`,
    'reiya' AS `client_id`,
    `convention_slug` AS `subject_key`,
    `created_at`
FROM `sortie`
WHERE `convention_slug` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `sortie` DROP COLUMN `convention_slug`;
