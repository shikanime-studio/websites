--> statement-breakpoint
ALTER TABLE `content` ADD `storage` text DEFAULT 'studio' NOT NULL;
ALTER TABLE `content` ADD `storage_name` text;--> statement-breakpoint
--> statement-breakpoint
ALTER TABLE `upload` ADD `storage` text DEFAULT 'studio' NOT NULL;
--> statement-breakpoint
ALTER TABLE `user` ADD `chosen_storage` text DEFAULT 'studio' NOT NULL;
ALTER TABLE `user` ADD `google_folder_id` text;
