CREATE TABLE `project_member` (
    `project_id` text NOT NULL,
    `person_id` text NOT NULL,
    `name` text NOT NULL,
    `image` text,
    `role` text NOT NULL,
    `joined_at` integer NOT NULL,
    PRIMARY KEY (`project_id`, `person_id`),
    FOREIGN KEY (`project_id`) REFERENCES `project` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_member_owner` ON `project_member` (`project_id`)
WHERE "project_member"."role" = 'owner';
--> statement-breakpoint
CREATE INDEX `project_member_projects` ON `project_member` (`person_id`);
--> statement-breakpoint
CREATE TABLE `project` (
    `id` text PRIMARY KEY NOT NULL,
    `name` text NOT NULL,
    `made_with` text,
    `created_at` integer NOT NULL
);
