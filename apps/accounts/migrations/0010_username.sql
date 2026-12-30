ALTER TABLE `user` ADD `username` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `user_username_unique` ON `user` (`username`);
--> statement-breakpoint
-- Lets the apps that are registered already ask who has a handle.
UPDATE `oauth_client` SET
    `client_credentials_scopes`
    = '["accounts.notify","accounts.handles.read"]'
WHERE `client_id` IN ('fade', 'reiya', 'sorties', 'transfert');
