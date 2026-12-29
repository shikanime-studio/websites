CREATE TABLE `push_device` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `session_id` text NOT NULL,
    `endpoint` text NOT NULL,
    `public_key` text NOT NULL,
    `auth` text NOT NULL,
    `language` text NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`session_id`) REFERENCES `session` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_device_endpoint` ON `push_device` (`endpoint`);
--> statement-breakpoint
CREATE INDEX `push_device_user` ON `push_device` (`user_id`);
--> statement-breakpoint
CREATE INDEX `push_device_session` ON `push_device` (`session_id`);
