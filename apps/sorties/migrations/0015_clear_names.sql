ALTER TABLE `sortie` RENAME COLUMN `photographer_id` TO `led_by`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `client_id` TO `requested_by`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `character_name` TO `character_names`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `shooting_date` TO `starts_local`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `location_query` TO `location_address`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `invitees` TO `guests`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `window_start` TO `window_starts_on`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `event_id` TO `google_event_id`;
--> statement-breakpoint
ALTER TABLE `sortie` RENAME COLUMN `event_link` TO `google_event_url`;
--> statement-breakpoint
DROP INDEX `sortie_photographer`;
--> statement-breakpoint
CREATE INDEX `sortie_led_by` ON `sortie` (`led_by`);
--> statement-breakpoint
DROP INDEX `sortie_client`;
--> statement-breakpoint
CREATE INDEX `sortie_requested_by` ON `sortie` (`requested_by`);
--> statement-breakpoint
ALTER TABLE `sortie_location` RENAME COLUMN `accuracy` TO `accuracy_meters`;
--> statement-breakpoint
ALTER TABLE `sortie_photo` RENAME COLUMN `size` TO `size_bytes`;
--> statement-breakpoint
ALTER TABLE `sortie_delivery` RENAME COLUMN `size` TO `size_bytes`;
--> statement-breakpoint
ALTER TABLE `sortie_busy` RENAME TO `sortie_busy_time`;
--> statement-breakpoint
DROP INDEX `sortie_busy_calendar`;
--> statement-breakpoint
CREATE INDEX `sortie_busy_time_calendar`
ON `sortie_busy_time` (`calendar_id`);
--> statement-breakpoint
ALTER TABLE `sortie_folder` RENAME TO `sortie_project`;
--> statement-breakpoint
ALTER TABLE `sortie_project` RENAME COLUMN `made_by` TO `created_by`;
--> statement-breakpoint
ALTER TABLE `sortie_project` RENAME COLUMN `seats` TO `members`;
--> statement-breakpoint
ALTER TABLE `photographer_profile`
RENAME COLUMN `requests` TO `request_policy`;
--> statement-breakpoint
ALTER TABLE `photographer_profile`
RENAME COLUMN `instagram` TO `instagram_handle`;
--> statement-breakpoint
DROP TABLE `notification`;
