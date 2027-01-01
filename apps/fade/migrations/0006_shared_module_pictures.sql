CREATE TABLE `shared_module_picture` (
    `module_id` text NOT NULL,
    `content_hash` text NOT NULL,
    `contents` blob NOT NULL,
    `sent_at` integer NOT NULL,
    PRIMARY KEY (`module_id`, `content_hash`),
    FOREIGN KEY (`module_id`) REFERENCES `shared_module` (
        `id`
    ) ON UPDATE NO ACTION ON DELETE CASCADE
);

CREATE INDEX `shared_module_picture_content` ON `shared_module_picture` (
    `content_hash`
);
