ALTER TABLE `transfer` RENAME TO `__old_transfer`;
--> statement-breakpoint
CREATE TABLE `transfer` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `title` text,
    `message` text,
    `password_hash` text,
    `sent_with` text,
    `download_count` integer DEFAULT 0 NOT NULL,
    `download_seen_count` integer DEFAULT 0 NOT NULL,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `transfer` (
    `id`,
    `user_id`,
    `title`,
    `sent_with`,
    `download_count`,
    `download_seen_count`,
    `created_at`,
    `expires_at`
)
SELECT
    CASE INSTR(`id`, '/')
        WHEN 0 THEN `id`
        ELSE SUBSTR(`id`, 1, INSTR(`id`, '/') - 1)
    END AS `link`,
    MIN(`user_id`) AS `user_id`,
    MAX(`title`) AS `title`,
    MAX(`sent_with`) AS `sent_with`,
    SUM(`downloads`) AS `download_count`,
    SUM(`download_seen`) AS `download_seen_count`,
    MIN(`created_at`) AS `created_at`,
    MIN(`expires_at`) AS `expires_at`
FROM `__old_transfer`
GROUP BY `link`;
--> statement-breakpoint
CREATE TABLE `transfer_file` (
    `transfer_id` text NOT NULL,
    `position` integer NOT NULL,
    `filename` text NOT NULL,
    `size_bytes` integer NOT NULL,
    `object_key` text NOT NULL,
    PRIMARY KEY (`transfer_id`, `position`),
    FOREIGN KEY (`transfer_id`) REFERENCES `transfer` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO `transfer_file` (
    `transfer_id`,
    `position`,
    `filename`,
    `size_bytes`,
    `object_key`
)
SELECT
    CASE INSTR(`id`, '/')
        WHEN 0 THEN `id`
        ELSE SUBSTR(`id`, 1, INSTR(`id`, '/') - 1)
    END AS `link`,
    `position`,
    `filename`,
    `size`,
    `object_key`
FROM `__old_transfer`;
--> statement-breakpoint
DROP TABLE `__old_transfer`;
--> statement-breakpoint
CREATE INDEX `transfer_sent` ON `transfer` (`user_id`, `expires_at`);
