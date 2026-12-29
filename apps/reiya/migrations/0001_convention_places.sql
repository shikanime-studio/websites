ALTER TABLE `events` ADD `slug` text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE `events` SET `slug` = 'convention-' || `id`;
--> statement-breakpoint
ALTER TABLE `events` ADD `timezone` text;
--> statement-breakpoint
ALTER TABLE `events` ADD `location_lat` real;
--> statement-breakpoint
ALTER TABLE `events` ADD `location_lng` real;
--> statement-breakpoint
CREATE UNIQUE INDEX `events_slug_unique` ON `events` (`slug`);
