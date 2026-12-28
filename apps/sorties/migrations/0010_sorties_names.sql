ALTER TABLE `commissions` RENAME TO `sorties`;
--> statement-breakpoint
ALTER TABLE `commission_attendees` RENAME TO `sortie_attendees`;
--> statement-breakpoint
ALTER TABLE `commission_locations` RENAME TO `sortie_locations`;
--> statement-breakpoint
ALTER TABLE `commission_characters` RENAME TO `sortie_characters`;
--> statement-breakpoint
ALTER TABLE `commission_cast` RENAME TO `sortie_cast`;
--> statement-breakpoint
ALTER TABLE `commission_invites` RENAME TO `sortie_invites`;
--> statement-breakpoint
ALTER TABLE `commission_photos` RENAME TO `sortie_photos`;
--> statement-breakpoint
ALTER TABLE `sortie_attendees` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_locations` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_characters` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_cast` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_invites` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_photos` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
ALTER TABLE `sortie_calendars` RENAME COLUMN `commission_id` TO `sortie_id`;
--> statement-breakpoint
DROP INDEX `commissions_photographer_idx`;
--> statement-breakpoint
CREATE INDEX `sorties_photographer_idx`
ON `sorties` (`photographer_id`);
--> statement-breakpoint
DROP INDEX `commissions_client_idx`;
--> statement-breakpoint
CREATE INDEX `sorties_client_idx`
ON `sorties` (`client_id`);
--> statement-breakpoint
DROP INDEX `commissions_share_token_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sorties_share_token_idx`
ON `sorties` (`share_token`);
--> statement-breakpoint
DROP INDEX `commission_attendees_unique_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_attendees_unique_idx`
ON `sortie_attendees` (`sortie_id`, `user_id`);
--> statement-breakpoint
DROP INDEX `commission_locations_user_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_locations_user_idx`
ON `sortie_locations` (`sortie_id`, `user_id`);
--> statement-breakpoint
DROP INDEX `commission_characters_unique_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_characters_unique_idx`
ON `sortie_characters` (`sortie_id`, `character_id`);
--> statement-breakpoint
DROP INDEX `commission_cast_user_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_cast_user_idx`
ON `sortie_cast` (`sortie_id`, `role`, `user_id`);
--> statement-breakpoint
DROP INDEX `commission_cast_commission_idx`;
--> statement-breakpoint
CREATE INDEX `sortie_cast_sortie_idx`
ON `sortie_cast` (`sortie_id`);
--> statement-breakpoint
DROP INDEX `commission_invites_token_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sortie_invites_token_idx`
ON `sortie_invites` (`token`);
--> statement-breakpoint
DROP INDEX `commission_invites_commission_idx`;
--> statement-breakpoint
CREATE INDEX `sortie_invites_sortie_idx`
ON `sortie_invites` (`sortie_id`);
--> statement-breakpoint
DROP INDEX `commission_photos_commission_idx`;
--> statement-breakpoint
CREATE INDEX `sortie_photos_sortie_idx`
ON `sortie_photos` (`sortie_id`);
--> statement-breakpoint
UPDATE `sortie_photos`
SET `object_key` = 'sorties/' || substr(`object_key`, 13)
WHERE `object_key` LIKE 'commissions/%';
--> statement-breakpoint
UPDATE `notifications` SET `related_type` = 'sortie'
WHERE `related_type` = 'commission';
--> statement-breakpoint
UPDATE `notifications`
SET `type` = 'sortie_' || substr(`type`, 12)
WHERE `type` LIKE 'commission\_%' ESCAPE '\';
