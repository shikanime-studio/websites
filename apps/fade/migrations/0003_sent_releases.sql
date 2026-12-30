CREATE TABLE `project_release` (
    `project_id` text NOT NULL,
    `transfer_id` text NOT NULL,
    `number` integer NOT NULL,
    `name` text,
    `photo_count` integer NOT NULL,
    `sender_id` text NOT NULL,
    `sender_name` text NOT NULL,
    `sent_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    PRIMARY KEY (`project_id`, `transfer_id`),
    FOREIGN KEY (`project_id`) REFERENCES `project` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);
