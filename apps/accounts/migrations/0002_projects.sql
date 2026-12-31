CREATE TABLE `project_invitation` (
    `id` text PRIMARY KEY NOT NULL,
    `project_id` text NOT NULL,
    `email` text NOT NULL,
    `role` text NOT NULL,
    `status` text NOT NULL,
    `expires_at` integer NOT NULL,
    `created_at` integer NOT NULL,
    `inviter_id` text NOT NULL,
    FOREIGN KEY (`project_id`) REFERENCES `project` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`inviter_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
CREATE INDEX `project_invitation_project` ON `project_invitation` (
    `project_id`
);
CREATE INDEX `project_invitation_email` ON `project_invitation` (`email`);
CREATE TABLE `project_member` (
    `id` text PRIMARY KEY NOT NULL,
    `project_id` text NOT NULL,
    `user_id` text NOT NULL,
    `role` text NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`project_id`) REFERENCES `project` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
CREATE UNIQUE INDEX `project_member_once` ON `project_member` (
    `project_id`, `user_id`
);
CREATE UNIQUE INDEX `project_member_owner` ON `project_member` (`project_id`)
WHERE "project_member"."role" = 'owner';
CREATE INDEX `project_member_user` ON `project_member` (`user_id`);
CREATE TABLE `project` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `slug` text NOT NULL,
    `logo` text,
    `metadata` text,
    `made_with` text,
    `created_at` integer NOT NULL
);
CREATE UNIQUE INDEX `project_slug_unique` ON `project` (`slug`);
ALTER TABLE `session` ADD `active_organization_id` text;
