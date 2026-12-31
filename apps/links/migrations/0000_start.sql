CREATE TABLE `account` (
    `id` text PRIMARY KEY NOT NULL,
    `account_id` text NOT NULL,
    `provider_id` text NOT NULL,
    `user_id` text NOT NULL,
    `access_token` text,
    `refresh_token` text,
    `id_token` text,
    `access_token_expires_at` integer,
    `refresh_token_expires_at` integer,
    `scope` text,
    `password` text,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE TABLE `page_link_sortie` (
    `link_id` text PRIMARY KEY NOT NULL,
    `share_token` text NOT NULL,
    `starts_local` text,
    `timezone` text NOT NULL,
    `over_at` integer,
    `read_at` integer NOT NULL,
    FOREIGN KEY (`link_id`) REFERENCES `page_link` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `page_link` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `name` text NOT NULL,
    `target_url` text NOT NULL,
    `position` integer NOT NULL,
    `added_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `page_link_target` ON `page_link` (`user_id`, `target_url`);
--> statement-breakpoint
CREATE INDEX `page_link_position` ON `page_link` (`user_id`, `position`);
CREATE TABLE `page` (
    `user_id` text PRIMARY KEY NOT NULL,
    `handle` text,
    `about` text,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `page_handle_unique` ON `page` (`handle`);
CREATE TABLE `rate_limits` (
    `id` text PRIMARY KEY NOT NULL,
    `key` text,
    `count` integer,
    `last_request` integer
);
--> statement-breakpoint
CREATE TABLE `session` (
    `id` text PRIMARY KEY NOT NULL,
    `expires_at` integer NOT NULL,
    `token` text NOT NULL,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL,
    `ip_address` text,
    `user_agent` text,
    `user_id` text NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);
CREATE TABLE `user` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `email` text NOT NULL,
    `email_verified` integer NOT NULL,
    `image` text,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL
);
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);
CREATE TABLE `verification` (
    `id` text PRIMARY KEY NOT NULL,
    `identifier` text NOT NULL,
    `value` text NOT NULL,
    `expires_at` integer NOT NULL,
    `created_at` integer NOT NULL,
    `updated_at` integer NOT NULL
);
