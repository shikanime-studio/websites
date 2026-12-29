CREATE TABLE `__new_drive_entry` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `folder` text NOT NULL,
    `name` text NOT NULL,
    `kind` text NOT NULL,
    `size` integer DEFAULT 0 NOT NULL,
    `revision` text,
    `modified_at` integer NOT NULL,
    `deleted_at` integer,
    `project` text,
    `added_by` text,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION,
    FOREIGN KEY (`added_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `__new_drive_entry` (
    `id`,
    `user_id`,
    `folder`,
    `name`,
    `kind`,
    `size`,
    `revision`,
    `modified_at`,
    `deleted_at`,
    `project`,
    `added_by`
)
SELECT
    `id`,
    `user_id`,
    `folder`,
    `name`,
    `kind`,
    `size`,
    nullif(`revision`, '') AS `revision`,
    `modified_at` / 1000 AS `modified_at`,
    `deleted_at` / 1000 AS `deleted_at`,
    nullif(`project`, '') AS `project`,
    nullif(`added_by`, '') AS `added_by`
FROM `drive_entry`;
--> statement-breakpoint
DROP TABLE `drive_entry`;
--> statement-breakpoint
ALTER TABLE `__new_drive_entry` RENAME TO `drive_entry`;
--> statement-breakpoint
CREATE TABLE `__new_transfer` (
    `id` text PRIMARY KEY NOT NULL,
    `filename` text NOT NULL,
    `size` integer NOT NULL,
    `position` integer DEFAULT 0 NOT NULL,
    `object_key` text NOT NULL,
    `user_id` text NOT NULL,
    `title` text,
    `sent_with` text,
    `downloads` integer DEFAULT 0 NOT NULL,
    `download_seen` integer DEFAULT 0 NOT NULL,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `__new_transfer` (
    `id`,
    `filename`,
    `size`,
    `position`,
    `object_key`,
    `user_id`,
    `title`,
    `sent_with`,
    `downloads`,
    `download_seen`,
    `created_at`,
    `expires_at`
)
SELECT
    `id`,
    `filename`,
    `size`,
    `position`,
    coalesce(nullif(`object_key`, ''), `id`) AS `object_key`,
    `user_id`,
    nullif(`title`, '') AS `title`,
    `sent_with`,
    `downloads`,
    `download_seen`,
    `created_at`,
    `expires_at`
FROM `transfer`;
--> statement-breakpoint
DROP TABLE `transfer`;
--> statement-breakpoint
ALTER TABLE `__new_transfer` RENAME TO `transfer`;
--> statement-breakpoint
CREATE TABLE `__new_drive_upload` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `entry` text,
    `over` text,
    `folder` text NOT NULL,
    `name` text NOT NULL,
    `size` integer NOT NULL,
    `multipart` text,
    `created_at` integer NOT NULL,
    `project` text,
    `added_by` text,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION,
    FOREIGN KEY (`added_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `__new_drive_upload` (
    `id`,
    `user_id`,
    `entry`,
    `over`,
    `folder`,
    `name`,
    `size`,
    `multipart`,
    `created_at`,
    `project`,
    `added_by`
)
SELECT
    `id`,
    `user_id`,
    `entry`,
    `over`,
    `folder`,
    `name`,
    `size`,
    `multipart`,
    `created_at` / 1000 AS `created_at`,
    nullif(`project`, '') AS `project`,
    nullif(`added_by`, '') AS `added_by`
FROM `drive_upload`;
--> statement-breakpoint
-- Dropping the uploads takes their parts along, so these wait elsewhere.
CREATE TABLE `__kept_part` AS SELECT
    `upload`,
    `part`,
    `etag`
FROM `drive_part`;
--> statement-breakpoint
DROP TABLE `drive_upload`;
--> statement-breakpoint
ALTER TABLE `__new_drive_upload` RENAME TO `drive_upload`;
--> statement-breakpoint
INSERT INTO `drive_part` (`upload`, `part`, `etag`)
SELECT
    `upload`,
    `part`,
    `etag`
FROM `__kept_part`;
--> statement-breakpoint
DROP TABLE `__kept_part`;
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_entry_name` ON `drive_entry` (
    `user_id`, `folder`, `name`
)
WHERE "drive_entry"."deleted_at" IS null AND "drive_entry"."project" IS null;
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_entry_project_name` ON `drive_entry` (
    `user_id`, `project`, `folder`, `name`
)
WHERE
    "drive_entry"."deleted_at" IS null AND "drive_entry"."project" IS NOT null;
--> statement-breakpoint
CREATE INDEX `drive_entry_deleted` ON `drive_entry` (`user_id`, `deleted_at`);
--> statement-breakpoint
CREATE INDEX `drive_upload_user` ON `drive_upload` (`user_id`);
