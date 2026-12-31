ALTER TABLE `events` ADD `slug` text DEFAULT '' NOT NULL;
UPDATE `events` SET `slug` = 'convention-' || `id`;
ALTER TABLE `events` ADD `timezone` text;
ALTER TABLE `events` ADD `location_lat` real;
ALTER TABLE `events` ADD `location_lng` real;
CREATE UNIQUE INDEX `events_slug_unique` ON `events` (`slug`);
