ALTER TABLE `sortie` RENAME COLUMN `photographer_id` TO `led_by`;
ALTER TABLE `sortie` RENAME COLUMN `client_id` TO `requested_by`;
ALTER TABLE `sortie` RENAME COLUMN `character_name` TO `character_names`;
ALTER TABLE `sortie` RENAME COLUMN `shooting_date` TO `starts_local`;
ALTER TABLE `sortie` RENAME COLUMN `location_query` TO `location_address`;
ALTER TABLE `sortie` RENAME COLUMN `invitees` TO `guests`;
ALTER TABLE `sortie` RENAME COLUMN `window_start` TO `window_starts_on`;
ALTER TABLE `sortie` RENAME COLUMN `event_id` TO `google_event_id`;
ALTER TABLE `sortie` RENAME COLUMN `event_link` TO `google_event_url`;
DROP INDEX `sortie_photographer`;
CREATE INDEX `sortie_led_by` ON `sortie` (`led_by`);
DROP INDEX `sortie_client`;
CREATE INDEX `sortie_requested_by` ON `sortie` (`requested_by`);
ALTER TABLE `sortie_location` RENAME COLUMN `accuracy` TO `accuracy_meters`;
ALTER TABLE `sortie_photo` RENAME COLUMN `size` TO `size_bytes`;
ALTER TABLE `sortie_delivery` RENAME COLUMN `size` TO `size_bytes`;
ALTER TABLE `sortie_busy` RENAME TO `sortie_busy_time`;
DROP INDEX `sortie_busy_calendar`;
CREATE INDEX `sortie_busy_time_calendar`
ON `sortie_busy_time` (`calendar_id`);
ALTER TABLE `sortie_folder` RENAME TO `sortie_project`;
ALTER TABLE `sortie_project` RENAME COLUMN `made_by` TO `created_by`;
ALTER TABLE `sortie_project` RENAME COLUMN `seats` TO `members`;
ALTER TABLE `photographer_profile`
RENAME COLUMN `requests` TO `request_policy`;
ALTER TABLE `photographer_profile`
RENAME COLUMN `instagram` TO `instagram_handle`;
DROP TABLE `notification`;
