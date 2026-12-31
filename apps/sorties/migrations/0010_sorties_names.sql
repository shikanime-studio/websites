ALTER TABLE `commissions` RENAME TO `sorties`;
ALTER TABLE `commission_attendees` RENAME TO `sortie_attendees`;
ALTER TABLE `commission_locations` RENAME TO `sortie_locations`;
ALTER TABLE `commission_characters` RENAME TO `sortie_characters`;
ALTER TABLE `commission_cast` RENAME TO `sortie_cast`;
ALTER TABLE `commission_invites` RENAME TO `sortie_invites`;
ALTER TABLE `commission_photos` RENAME TO `sortie_photos`;
ALTER TABLE `sortie_attendees` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_locations` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_characters` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_cast` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_invites` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_photos` RENAME COLUMN `commission_id` TO `sortie_id`;
ALTER TABLE `sortie_calendars` RENAME COLUMN `commission_id` TO `sortie_id`;
DROP INDEX `commissions_photographer_idx`;
CREATE INDEX `sorties_photographer_idx`
ON `sorties` (`photographer_id`);
DROP INDEX `commissions_client_idx`;
CREATE INDEX `sorties_client_idx`
ON `sorties` (`client_id`);
DROP INDEX `commissions_share_token_idx`;
CREATE UNIQUE INDEX `sorties_share_token_idx`
ON `sorties` (`share_token`);
DROP INDEX `commission_attendees_unique_idx`;
CREATE UNIQUE INDEX `sortie_attendees_unique_idx`
ON `sortie_attendees` (`sortie_id`, `user_id`);
DROP INDEX `commission_locations_user_idx`;
CREATE UNIQUE INDEX `sortie_locations_user_idx`
ON `sortie_locations` (`sortie_id`, `user_id`);
DROP INDEX `commission_characters_unique_idx`;
CREATE UNIQUE INDEX `sortie_characters_unique_idx`
ON `sortie_characters` (`sortie_id`, `character_id`);
DROP INDEX `commission_cast_user_idx`;
CREATE UNIQUE INDEX `sortie_cast_user_idx`
ON `sortie_cast` (`sortie_id`, `role`, `user_id`);
DROP INDEX `commission_cast_commission_idx`;
CREATE INDEX `sortie_cast_sortie_idx`
ON `sortie_cast` (`sortie_id`);
DROP INDEX `commission_invites_token_idx`;
CREATE UNIQUE INDEX `sortie_invites_token_idx`
ON `sortie_invites` (`token`);
DROP INDEX `commission_invites_commission_idx`;
CREATE INDEX `sortie_invites_sortie_idx`
ON `sortie_invites` (`sortie_id`);
DROP INDEX `commission_photos_commission_idx`;
CREATE INDEX `sortie_photos_sortie_idx`
ON `sortie_photos` (`sortie_id`);
UPDATE `sortie_photos`
SET `object_key` = 'sorties/' || substr(`object_key`, 13)
WHERE `object_key` LIKE 'commissions/%';
UPDATE `notifications` SET `related_type` = 'sortie'
WHERE `related_type` = 'commission';
UPDATE `notifications`
SET `type` = 'sortie_' || substr(`type`, 12)
WHERE `type` LIKE 'commission\_%' ESCAPE '\';
