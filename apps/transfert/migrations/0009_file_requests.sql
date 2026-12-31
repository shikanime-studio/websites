CREATE TABLE `file_request` (
    `id` text PRIMARY KEY NOT NULL,
    `user_id` text NOT NULL,
    `title` text NOT NULL,
    `message` text,
    `created_at` integer NOT NULL,
    `expires_at` integer NOT NULL,
    FOREIGN KEY (`user_id`) REFERENCES `user` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE NO ACTION
);
CREATE INDEX `file_request_made` ON `file_request` (`user_id`, `expires_at`);
CREATE TABLE `received_transfer` (
    `transfer_id` text PRIMARY KEY NOT NULL,
    `file_request_id` text,
    `sender_name` text NOT NULL,
    `arrived_at` integer,
    FOREIGN KEY (`transfer_id`) REFERENCES `transfer` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE,
    FOREIGN KEY (`file_request_id`) REFERENCES `file_request` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE SET NULL
);
CREATE INDEX `received_transfer_request` ON `received_transfer` (
    `file_request_id`
);
