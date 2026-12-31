ALTER TABLE `session` ADD `impersonated_by` text;
ALTER TABLE `user` ADD `role` text;
ALTER TABLE `user` ADD `banned` integer;
ALTER TABLE `user` ADD `ban_reason` text;
ALTER TABLE `user` ADD `ban_expires` integer;
-- The apps that the script registered belong to the studio, so to its admins.
UPDATE `oauth_client` SET `reference_id` = 'studio'
WHERE `user_id` IS NULL;
