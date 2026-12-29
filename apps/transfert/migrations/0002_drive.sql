CREATE TABLE `drive_entry` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `folder` text NOT NULL,
    `name` text NOT NULL,
    `kind` text NOT NULL,
    `size` integer DEFAULT 0 NOT NULL,
    `revision` text DEFAULT '' NOT NULL,
    `modified_at` integer NOT NULL,
    `deleted_at` integer,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_entry_name` ON `drive_entry` (
    `user_id`, `folder`, `name`
)
WHERE "drive_entry"."deleted_at" IS null;
--> statement-breakpoint
CREATE INDEX `drive_entry_deleted` ON `drive_entry` (`user_id`, `deleted_at`);
--> statement-breakpoint
CREATE TABLE `drive_part` (
    `upload` text NOT NULL,
    `part` integer NOT NULL,
    `etag` text NOT NULL,
    PRIMARY KEY (`upload`, `part`),
    FOREIGN KEY (`upload`) REFERENCES `drive_upload` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `drive_upload` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `entry` text,
    `over` text,
    `folder` text NOT NULL,
    `name` text NOT NULL,
    `size` integer NOT NULL,
    `multipart` text,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
--> statement-breakpoint
CREATE INDEX `drive_upload_user` ON `drive_upload` (`user_id`);
