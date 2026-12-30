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
CREATE TABLE `box` (
    `id` text PRIMARY KEY NOT NULL,
    `person_id` text NOT NULL,
    `kind` text NOT NULL,
    `made_with` text NOT NULL,
    `last_change` integer DEFAULT 0 NOT NULL,
    `last_forgotten_change` integer DEFAULT 0 NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`person_id`) REFERENCES `person` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `box_person` ON `box` (`person_id`);--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `box_drive` ON `box` (`person_id`)
WHERE "box"."kind" = 'drive';
CREATE TABLE `content` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `size_bytes` integer NOT NULL,
    `created_at` integer NOT NULL,
    `unused_since` integer,
    `storage` text DEFAULT 'studio' NOT NULL,
    `storage_name` text,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `content_box` ON `content` (`box_id`);--> statement-breakpoint
--> statement-breakpoint
CREATE INDEX `content_unused` ON `content` (`unused_since`);
CREATE TABLE `entry` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `folder_id` text NOT NULL,
    `name` text NOT NULL,
    `kind` text NOT NULL,
    `size_bytes` integer DEFAULT 0 NOT NULL,
    `content_id` text,
    `modified_at` integer NOT NULL,
    `deleted_at` integer,
    `last_change` integer NOT NULL,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
--> statement-breakpoint
CREATE UNIQUE INDEX `entry_name` ON `entry` (`box_id`, `folder_id`, `name`)
WHERE "entry"."deleted_at" IS null;
--> statement-breakpoint
CREATE INDEX `entry_change` ON `entry` (`box_id`, `last_change`, `id`);
CREATE INDEX `entry_content` ON `entry` (`content_id`);--> statement-breakpoint
CREATE INDEX `entry_deleted` ON `entry` (`deleted_at`);--> statement-breakpoint
CREATE TABLE `person` (
    `id` text PRIMARY KEY NOT NULL,
    `storage_since` integer,
    `used_bytes` integer DEFAULT 0 NOT NULL,
    `chosen_storage` text DEFAULT 'studio' NOT NULL,
    `google_folder_id` text
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
    `id` text PRIMARY KEY NOT NULL,
    `key` text,
    `count` integer,
    `last_request` integer
);
--> statement-breakpoint
CREATE TABLE `retention_content` (
    `retention_id` text NOT NULL,
    `content_id` text NOT NULL,
    PRIMARY KEY (`retention_id`, `content_id`),
    FOREIGN KEY (`retention_id`) REFERENCES `retention` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`content_id`) REFERENCES `content` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
--> statement-breakpoint
CREATE INDEX `retention_content_content` ON `retention_content` (`content_id`);
CREATE TABLE `retention` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `read_with` text,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `retention_box` ON `retention` (`box_id`);--> statement-breakpoint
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
CREATE TABLE `upload_part` (
    `upload_id` text NOT NULL,
    `part_number` integer NOT NULL,
    `etag` text NOT NULL,
    PRIMARY KEY (`upload_id`, `part_number`),
    FOREIGN KEY (`upload_id`) REFERENCES `upload` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `upload` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `entry_id` text,
    `replaced_content_id` text,
    `kind` text NOT NULL,
    `folder_id` text,
    `name` text,
    `size_bytes` integer NOT NULL,
    `multipart_id` text,
    `created_at` integer NOT NULL,
    `finished_at` integer,
    `cancelled_at` integer,
    `storage` text DEFAULT 'studio' NOT NULL,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `upload_box` ON `upload` (`box_id`);--> statement-breakpoint
--> statement-breakpoint
CREATE INDEX `upload_created` ON `upload` (`created_at`);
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
