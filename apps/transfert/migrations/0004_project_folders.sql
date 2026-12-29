DROP INDEX `drive_entry_name`;
--> statement-breakpoint
ALTER TABLE `drive_entry` ADD `project` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `drive_entry` ADD `added_by` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_entry_name` ON `drive_entry` (
    `user_id`, `project`, `folder`, `name`
)
WHERE "drive_entry"."deleted_at" IS null;
--> statement-breakpoint
ALTER TABLE `drive_upload` ADD `project` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `drive_upload` ADD `added_by` text DEFAULT '' NOT NULL;
