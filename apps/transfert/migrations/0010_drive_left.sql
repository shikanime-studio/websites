DROP TABLE `drive_entry`;--> statement-breakpoint
DROP TABLE `drive_home`;--> statement-breakpoint
DROP TABLE `drive_part`;--> statement-breakpoint
DROP TABLE `drive_upload`;--> statement-breakpoint
DELETE FROM `account` WHERE `provider_id` IN ('google', 'accounts-fade-projects');