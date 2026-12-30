CREATE TABLE `shared_module_report` (
    `module_id` text NOT NULL,
    `reported_by` text NOT NULL,
    `reason` text NOT NULL,
    `reported_at` integer NOT NULL,
    PRIMARY KEY (`module_id`, `reported_by`),
    FOREIGN KEY (`module_id`) REFERENCES `shared_module` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`reported_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `shared_module_version` (
    `module_id` text NOT NULL,
    `number` integer NOT NULL,
    `name` text NOT NULL,
    `author_name` text NOT NULL,
    `about` text NOT NULL,
    `tags` text NOT NULL,
    `source` text,
    `settings` text,
    `state` text NOT NULL,
    `sent_at` integer NOT NULL,
    `reviewed_at` integer,
    `reviewed_by` text,
    `note` text,
    PRIMARY KEY (`module_id`, `number`),
    FOREIGN KEY (`module_id`) REFERENCES `shared_module` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`reviewed_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shared_module_version_waiting` ON `shared_module_version` (
    `module_id`
)
WHERE "shared_module_version"."state" = 'waiting';
--> statement-breakpoint
CREATE INDEX `shared_module_version_state` ON `shared_module_version` (
    `state`, `sent_at`
);
--> statement-breakpoint
CREATE TABLE `shared_module` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `kind` text NOT NULL,
    `added_count` integer DEFAULT 0 NOT NULL,
    `created_at` integer NOT NULL,
    `left_at` integer,
    `stopped_at` integer,
    `stopped_by` text,
    `stop_reason` text,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`stopped_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX `shared_module_sent` ON `shared_module` (`user_id`);
