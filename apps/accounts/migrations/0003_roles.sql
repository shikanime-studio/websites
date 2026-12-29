ALTER TABLE `session` ADD `impersonated_by` text;
--> statement-breakpoint
ALTER TABLE `user` ADD `role` text;
--> statement-breakpoint
ALTER TABLE `user` ADD `banned` integer;
--> statement-breakpoint
ALTER TABLE `user` ADD `ban_reason` text;
--> statement-breakpoint
ALTER TABLE `user` ADD `ban_expires` integer;
--> statement-breakpoint
-- The apps that the script registered belong to the studio, so to its admins.
UPDATE `oauth_client` SET `reference_id` = 'studio'
WHERE `user_id` IS NULL;
