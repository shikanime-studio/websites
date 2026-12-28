CREATE TABLE `sortie_folders` (
    `sortie_id` integer PRIMARY KEY NOT NULL,
    `project_id` text NOT NULL,
    `made_by` text NOT NULL,
    `seats` text DEFAULT '[]' NOT NULL,
    `created_at` integer NOT NULL,
    FOREIGN KEY (`sortie_id`) REFERENCES `sorties` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`made_by`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
