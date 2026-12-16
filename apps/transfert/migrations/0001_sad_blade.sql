--> statement-breakpoint
ALTER TABLE `transfer` ADD `position` integer DEFAULT 0 NOT NULL;
ALTER TABLE `transfer` ADD `object_key` text DEFAULT '' NOT NULL;
