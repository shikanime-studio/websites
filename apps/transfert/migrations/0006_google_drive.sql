CREATE TABLE `drive_home` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `project` text,
    `google_id` text NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_home_own` ON `drive_home` (`user_id`)
WHERE "drive_home"."project" IS null;
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_home_project` ON `drive_home` (`user_id`, `project`)
WHERE "drive_home"."project" IS NOT null;
--> statement-breakpoint
ALTER TABLE `drive_entry` ADD `google_id` text;
--> statement-breakpoint
ALTER TABLE `drive_upload` ADD `google_id` text;
