CREATE TABLE `drive_home` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `project` text,
    `google_id` text NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
CREATE UNIQUE INDEX `drive_home_own` ON `drive_home` (`user_id`)
WHERE "drive_home"."project" IS null;
CREATE UNIQUE INDEX `drive_home_project` ON `drive_home` (`user_id`, `project`)
WHERE "drive_home"."project" IS NOT null;
ALTER TABLE `drive_entry` ADD `google_id` text;
ALTER TABLE `drive_upload` ADD `google_id` text;
