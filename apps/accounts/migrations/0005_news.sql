CREATE TABLE `muted_news` (
    `user_id` text NOT NULL,
    `app` text NOT NULL,
    PRIMARY KEY (`user_id`, `app`),
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `news` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `app` text NOT NULL,
    `key` text NOT NULL,
    `words` text NOT NULL,
    `path` text NOT NULL,
    `told_at` integer NOT NULL,
    `read_at` integer,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `news_key` ON `news` (`user_id`, `app`, `key`);
--> statement-breakpoint
CREATE INDEX `news_told` ON `news` (`user_id`, `told_at`);
--> statement-breakpoint
-- Lets the apps that are registered already tell news, in their own name.
UPDATE `oauth_client` SET
    `client_credentials_scopes` = '["accounts.notify"]',
    `grant_types`
    = '["authorization_code","refresh_token","client_credentials"]'
WHERE `client_id` IN ('fade', 'reiya', 'sorties', 'transfert');
