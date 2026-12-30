-- Not made anew: that would drop the table, and who follows what with it.
ALTER TABLE `series` ADD COLUMN `description_kept` text;
--> statement-breakpoint
UPDATE `series` SET `description_kept` = NULLIF(`description`, '');
--> statement-breakpoint
ALTER TABLE `series` DROP COLUMN `description`;
--> statement-breakpoint
ALTER TABLE `series` RENAME COLUMN `description_kept` TO `description`;
--> statement-breakpoint
ALTER TABLE `series` ADD COLUMN `image_url_kept` text;
--> statement-breakpoint
UPDATE `series` SET `image_url_kept` = NULLIF(`image_url`, '');
--> statement-breakpoint
ALTER TABLE `series` DROP COLUMN `image_url`;
--> statement-breakpoint
ALTER TABLE `series` RENAME COLUMN `image_url_kept` TO `image_url`;
--> statement-breakpoint
ALTER TABLE `series` ADD COLUMN `japanese_name` text;
--> statement-breakpoint
ALTER TABLE `series` ADD COLUMN `article_count` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `character` ADD COLUMN `description_kept` text;
--> statement-breakpoint
UPDATE `character` SET `description_kept` = NULLIF(`description`, '');
--> statement-breakpoint
ALTER TABLE `character` DROP COLUMN `description`;
--> statement-breakpoint
ALTER TABLE `character` RENAME COLUMN `description_kept` TO `description`;
--> statement-breakpoint
ALTER TABLE `character` ADD COLUMN `image_url_kept` text;
--> statement-breakpoint
UPDATE `character` SET `image_url_kept` = NULLIF(`image_url`, '');
--> statement-breakpoint
ALTER TABLE `character` DROP COLUMN `image_url`;
--> statement-breakpoint
ALTER TABLE `character` RENAME COLUMN `image_url_kept` TO `image_url`;
--> statement-breakpoint
ALTER TABLE `character` ADD COLUMN `japanese_name` text;
--> statement-breakpoint
ALTER TABLE `character` ADD COLUMN `article_count` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX `character_best_known` ON `character` (`article_count`, `id`);
--> statement-breakpoint
CREATE TABLE `character_series` (
    `character_id` text NOT NULL,
    `series_id` text NOT NULL,
    PRIMARY KEY (`character_id`, `series_id`),
    FOREIGN KEY (`character_id`) REFERENCES `character` (`id`)
    ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`series_id`) REFERENCES `series` (`id`)
    ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `character_series_characters`
ON `character_series` (`series_id`);
--> statement-breakpoint
CREATE TABLE `source` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `website_url` text NOT NULL,
    `license_name` text NOT NULL,
    `license_url` text NOT NULL,
    `cursor` text
);
--> statement-breakpoint
CREATE TABLE `source_entry` (
    `source_id` text NOT NULL,
    `external_id` text NOT NULL,
    `source_url` text NOT NULL,
    `series_id` text,
    `character_id` text,
    `content` text NOT NULL,
    `changed_at` integer NOT NULL,
    PRIMARY KEY (`source_id`, `external_id`),
    FOREIGN KEY (`source_id`) REFERENCES `source` (`id`)
    ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`series_id`) REFERENCES `series` (`id`)
    ON UPDATE NO ACTION ON DELETE SET NULL,
    FOREIGN KEY (`character_id`) REFERENCES `character` (`id`)
    ON UPDATE NO ACTION ON DELETE SET NULL,
    CONSTRAINT `source_entry_one_thing`
    CHECK (`series_id` IS NULL OR `character_id` IS NULL)
);
--> statement-breakpoint
CREATE INDEX `source_entry_series` ON `source_entry` (`series_id`);
--> statement-breakpoint
CREATE INDEX `source_entry_character` ON `source_entry` (`character_id`);
--> statement-breakpoint
CREATE TABLE `source_run` (
    `id` text PRIMARY KEY NOT NULL,
    `source_id` text NOT NULL,
    `started_at` integer NOT NULL,
    `finished_at` integer,
    `state` text NOT NULL,
    `added_count` integer DEFAULT 0 NOT NULL,
    `changed_count` integer DEFAULT 0 NOT NULL,
    `error_message` text,
    FOREIGN KEY (`source_id`) REFERENCES `source` (`id`)
    ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `source_run_latest` ON `source_run` (`source_id`, `started_at`);
--> statement-breakpoint
CREATE VIRTUAL TABLE `character_name` USING fts5 (
    name, japanese_name, character_id UNINDEXED
);
--> statement-breakpoint
INSERT INTO `character_name` (`rowid`, `name`, `japanese_name`, `character_id`)
SELECT
    `rowid`,
    `name`,
    `japanese_name`,
    `id` AS `character_id`
FROM `character`;
--> statement-breakpoint
CREATE TRIGGER `character_named` AFTER INSERT ON `character`
BEGIN
    INSERT INTO `character_name` (
        `rowid`, `name`, `japanese_name`, `character_id`
    )
    VALUES (new.`rowid`, new.`name`, new.`japanese_name`, new.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `character_renamed` AFTER UPDATE ON `character`
WHEN
    old.`name` IS NOT new.`name`
    OR old.`japanese_name` IS NOT new.`japanese_name`
BEGIN
    UPDATE `character_name`
    SET `name` = new.`name`, `japanese_name` = new.`japanese_name`
    WHERE `rowid` = new.`rowid`;
END;
--> statement-breakpoint
CREATE TRIGGER `character_unnamed` AFTER DELETE ON `character`
BEGIN
    DELETE FROM `character_name`
    WHERE `rowid` = old.`rowid`;
END;
--> statement-breakpoint
CREATE VIRTUAL TABLE `series_name` USING fts5 (
    name, japanese_name, series_id UNINDEXED
);
--> statement-breakpoint
INSERT INTO `series_name` (`rowid`, `name`, `japanese_name`, `series_id`)
SELECT
    `rowid`,
    `name`,
    `japanese_name`,
    `id` AS `series_id`
FROM `series`;
--> statement-breakpoint
CREATE TRIGGER `series_named` AFTER INSERT ON `series`
BEGIN
    INSERT INTO `series_name` (`rowid`, `name`, `japanese_name`, `series_id`)
    VALUES (new.`rowid`, new.`name`, new.`japanese_name`, new.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `series_renamed` AFTER UPDATE ON `series`
WHEN
    old.`name` IS NOT new.`name`
    OR old.`japanese_name` IS NOT new.`japanese_name`
BEGIN
    UPDATE `series_name`
    SET `name` = new.`name`, `japanese_name` = new.`japanese_name`
    WHERE `rowid` = new.`rowid`;
END;
--> statement-breakpoint
CREATE TRIGGER `series_unnamed` AFTER DELETE ON `series`
BEGIN
    DELETE FROM `series_name`
    WHERE `rowid` = old.`rowid`;
END;
