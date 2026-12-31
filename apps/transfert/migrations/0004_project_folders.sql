DROP INDEX `drive_entry_name`;
ALTER TABLE `drive_entry` ADD `project` text DEFAULT '' NOT NULL;
ALTER TABLE `drive_entry` ADD `added_by` text DEFAULT '' NOT NULL;
CREATE UNIQUE INDEX `drive_entry_name` ON `drive_entry` (
    `user_id`, `project`, `folder`, `name`
)
WHERE "drive_entry"."deleted_at" IS null;
ALTER TABLE `drive_upload` ADD `project` text DEFAULT '' NOT NULL;
ALTER TABLE `drive_upload` ADD `added_by` text DEFAULT '' NOT NULL;
