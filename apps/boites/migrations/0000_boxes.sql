CREATE TABLE `box` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `kind` text NOT NULL,
    `made_with` text NOT NULL,
    `last_change` integer DEFAULT 0 NOT NULL,
    `last_forgotten_change` integer DEFAULT 0 NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `box_user` ON `box` (`user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `box_drive` ON `box` (`user_id`)
WHERE "box"."kind" = 'drive';
--> statement-breakpoint
CREATE TABLE `content` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `size_bytes` integer NOT NULL,
    `created_at` integer NOT NULL,
    `unused_since` integer,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `content_box` ON `content` (`box_id`);
--> statement-breakpoint
CREATE INDEX `content_unused` ON `content` (`unused_since`);
--> statement-breakpoint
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
CREATE UNIQUE INDEX `entry_name` ON `entry` (`box_id`, `folder_id`, `name`)
WHERE "entry"."deleted_at" IS null;
--> statement-breakpoint
CREATE INDEX `entry_change` ON `entry` (`box_id`, `last_change`, `id`);
--> statement-breakpoint
CREATE INDEX `entry_content` ON `entry` (`content_id`);
--> statement-breakpoint
CREATE INDEX `entry_deleted` ON `entry` (`deleted_at`);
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
CREATE INDEX `retention_content_content` ON `retention_content` (`content_id`);
--> statement-breakpoint
CREATE TABLE `retention` (
    `id` text PRIMARY KEY NOT NULL,
    `box_id` text NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `retention_box` ON `retention` (`box_id`);
--> statement-breakpoint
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
    FOREIGN KEY (`box_id`) REFERENCES `box` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `upload_box` ON `upload` (`box_id`);
--> statement-breakpoint
CREATE INDEX `upload_created` ON `upload` (`created_at`);
--> statement-breakpoint
CREATE TABLE `user` (
    `id` text PRIMARY KEY NOT NULL,
    `storage_since` integer
);
