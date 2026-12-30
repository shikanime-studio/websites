CREATE TABLE `project_invitation` (
    `id` text PRIMARY KEY NOT NULL,
    `project_id` text NOT NULL,
    `email` text NOT NULL,
    `role` text NOT NULL,
    `invited_by` text NOT NULL,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    FOREIGN KEY (`project_id`) REFERENCES `project` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`invited_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_invitation_address` ON `project_invitation` (
    `project_id`, `email`
);
--> statement-breakpoint
CREATE INDEX `project_invitation_email` ON `project_invitation` (`email`);
