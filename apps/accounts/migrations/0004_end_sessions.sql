-- A session can only be deleted once no token names it, so signing out left it
-- open. SQLite can't change a foreign key: both tables are made again. Nothing
-- refers to them, so no row is without its parent at any point.
CREATE TABLE `new_oauth_access_token` (
    `id` text PRIMARY KEY NOT NULL,
    `token` text NOT NULL,
    `client_id` text NOT NULL,
    `session_id` text,
    `user_id` text,
    `reference_id` text,
    `authorization_code_id` text,
    `resources` text,
    `requested_user_info_claims` text,
    `refresh_id` text,
    `expires_at` integer NOT NULL,
    `created_at` integer NOT NULL,
    `revoked` integer,
    `confirmation` text,
    `scopes` text NOT NULL,
    FOREIGN KEY (`client_id`) REFERENCES `oauth_client` (
        `client_id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION,
    FOREIGN KEY (`session_id`) REFERENCES `session` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `new_oauth_access_token` (
    `id`, `token`, `client_id`, `session_id`, `user_id`, `reference_id`,
    `authorization_code_id`, `resources`, `requested_user_info_claims`,
    `refresh_id`, `expires_at`, `created_at`, `revoked`, `confirmation`,
    `scopes`
)
SELECT
    `id`,
    `token`,
    `client_id`,
    `session_id`,
    `user_id`,
    `reference_id`,
    `authorization_code_id`,
    `resources`,
    `requested_user_info_claims`,
    `refresh_id`,
    `expires_at`,
    `created_at`,
    `revoked`,
    `confirmation`,
    `scopes`
FROM `oauth_access_token`;
--> statement-breakpoint
DROP TABLE `oauth_access_token`;
--> statement-breakpoint
ALTER TABLE `new_oauth_access_token` RENAME TO `oauth_access_token`;
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_access_token_token_unique`
ON `oauth_access_token` (`token`);
--> statement-breakpoint
CREATE TABLE `new_oauth_refresh_token` (
    `id` text PRIMARY KEY NOT NULL,
    `token` text NOT NULL,
    `client_id` text NOT NULL,
    `session_id` text,
    `user_id` text NOT NULL,
    `reference_id` text,
    `authorization_code_id` text,
    `resources` text,
    `requested_user_info_claims` text,
    `expires_at` integer NOT NULL,
    `created_at` integer NOT NULL,
    `revoked` integer,
    `rotated_at` integer,
    `rotation_replay_response` text,
    `rotation_replay_expires_at` integer,
    `auth_time` integer,
    `confirmation` text,
    `scopes` text NOT NULL,
    FOREIGN KEY (`client_id`) REFERENCES `oauth_client` (
        `client_id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION,
    FOREIGN KEY (`session_id`) REFERENCES `session` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
INSERT INTO `new_oauth_refresh_token` (
    `id`, `token`, `client_id`, `session_id`, `user_id`, `reference_id`,
    `authorization_code_id`, `resources`, `requested_user_info_claims`,
    `expires_at`, `created_at`, `revoked`, `rotated_at`,
    `rotation_replay_response`, `rotation_replay_expires_at`, `auth_time`,
    `confirmation`, `scopes`
)
SELECT
    `id`,
    `token`,
    `client_id`,
    `session_id`,
    `user_id`,
    `reference_id`,
    `authorization_code_id`,
    `resources`,
    `requested_user_info_claims`,
    `expires_at`,
    `created_at`,
    `revoked`,
    `rotated_at`,
    `rotation_replay_response`,
    `rotation_replay_expires_at`,
    `auth_time`,
    `confirmation`,
    `scopes`
FROM `oauth_refresh_token`;
--> statement-breakpoint
DROP TABLE `oauth_refresh_token`;
--> statement-breakpoint
ALTER TABLE `new_oauth_refresh_token` RENAME TO `oauth_refresh_token`;
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_refresh_token_token_unique`
ON `oauth_refresh_token` (`token`);
